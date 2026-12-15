# ResiliTwin bench sensor wiring

This guide connects a **DHT22 temperature sensor** and an **SW-420 digital vibration switch breakout** to one supported development board. It is for a low-voltage, 3.3 V bench setup. The sensor readings are for the ResiliTwin **Device demo** stream.

## Before you wire

- Use a Raspberry Pi computer with a standard 40-pin header (not a Pico), a classic ESP32 DevKitC / Arduino **ESP32 Dev Module**, or a **NodeMCU 1.0 ESP-12E USB development board**. The pin names below are board-specific; do not transfer them to an unlisted clone or bare module.
- Check that both sensors are rated for 3.3 V supply and that the SW-420 breakout supplies a defined 3.3 V logic level at **DO/OUT**. Some breakouts switch the output LOW when triggered; the sketch defaults to HIGH and lets you change the active level to match your module.
- Run both sensors from the board's **3V3** pin. Join sensor grounds to board **GND**. Never put 5 V on a GPIO or sensor rail in this setup.
- Power the Raspberry Pi from its normal USB-C or micro-USB supply. Power the ESP32 or NodeMCU development board through its USB socket. Do not connect USB/VIN/5V to either sensor.
- Disconnect board power before wiring or changing connections. Check the board labels and sensor labels, then verify the completed wiring with power still disconnected.

## Wiring map

| Board | SW-420 DO / OUT | DHT22 DATA | DHT22 pull-up | Sensor supply | Common ground |
| --- | --- | --- | --- | --- | --- |
| Raspberry Pi 40-pin header | Physical pin 11 / BCM GPIO17 | Physical pin 7 / BCM GPIO4 | 10 kΩ from DATA to 3V3, unless the DHT22 breakout already has one | Physical pin 1 / 3V3 | Physical pin 6 / GND |
| Classic ESP32 DevKitC / Arduino ESP32 Dev Module | GPIO34 / IO34 | GPIO21 / IO21 | 10 kΩ from DATA to 3V3, unless the DHT22 breakout already has one | Board 3V3 | Board GND |
| NodeMCU 1.0 ESP-12E USB development board | D6 / GPIO12 | D2 / GPIO4 | 10 kΩ from DATA to 3V3, unless the DHT22 breakout already has one | Board 3V3 | Board GND |

All rows use the same two supply nets: connect **DHT22 VDD and SW-420 VCC to 3V3**; connect **DHT22 GND and SW-420 GND to common GND**. Connect SW-420 **DO/OUT** to the listed input. Leave **AO** unconnected if the breakout has an analog output. The pull-up is a separate component between DHT22 DATA and 3V3; it is not a series resistor in the DATA wire. A three-pin DHT22 module may already include the pull-up.

The ESP32's GPIO34 is input-only and has no internal pull-up or pull-down. It is suitable for the SW-420 digital input, which is why this mapping does not rely on an internal pull resistor.

## DHT22 pin identification

For the **bare four-pin DHT22**, hold the grille facing you with the pins pointing down. From left to right the pins are **VDD, DATA, NC, GND**. Leave NC unconnected. Fit a **10 kΩ resistor from DATA to 3V3** unless your particular sensor board already provides a pull-up.

For a **three-pin breakout/module**, use its printed labels such as `+`, `OUT`/`DATA`, and `-` or `GND`; physical pin order differs among modules. Confirm its supply and pull-up arrangement from that module's documentation before connecting it.

## Unpowered verification

1. Identify the exact board variant and locate its printed 3V3 and GND labels. Find the board-specific signal labels from the table above.
2. Identify the DHT22 pinout or module labels. Confirm the separate 10 kΩ DATA-to-3V3 pull-up is present when required.
3. Confirm SW-420 VCC goes only to 3V3, GND goes to common GND, and DO/OUT goes only to the selected GPIO. Leave AO unused.
4. Check that no wire bridges 3V3 to GND and that no signal or sensor lead touches USB/VIN/5V. Recheck each wire at both ends.
5. Only after this check, connect the board's normal USB power source.

## Module behavior and sample timing

The SW-420 is a threshold switch, not an accelerometer. Its potentiometer changes the trigger threshold. The ResiliTwin sketches default to **active HIGH / `True`**; set the configured active level to LOW if your module asserts DO low. Verify the level against the actual module's documentation or by observing DO during a safe bench test.

The sketches sample approximately every **2.5 seconds**. A DHT22 read can fail or return no value during a cycle; that cycle is skipped rather than filled with an invented temperature. Allow the sensor to settle after power-up. If the SW-420 input appears inverted, change its configured active level instead of assuming all modules use the same polarity.

## Device demo and connection

Only temperature is measured from the DHT22. The SW-420 contributes a binary switch state used as a vibration proxy. Voltage and current fields in the demo payload are example values, not electrical measurements. The dashboard labels this stream **Device demo**. To verify the switch, watch for its state to change in the sketch output; the stock proxy values are both below the dashboard’s warning threshold.

Connect the device and dashboard host to a network where the board can reach the ResiliTwin WebSocket service. In the **Devices** page, copy the sketch for the selected asset and replace the host address with the computer running the service. The device URL has this form:

```text
ws://<server-ip>:3001/ws?machine=Motor%20MK7
```

Use the selected asset's URL-encoded name in place of `Motor%20MK7`. If device ingest requires a token, append `&token=<device-token>`. Configure/enable device ingest in **Devices** or **Settings**; an operator access token in Settings is distinct from the optional device ingest token.

If ingest is enabled and the device stops sending, the last reading remains visible and becomes **stale**. An asset without device readings waits for its first sample. When ingest is disabled, the server simulation runs instead. The standalone workspace can show its separately labelled **Local simulation** when no backend is available.

## Troubleshooting

- **Board does not start or resets:** disconnect power and recheck that both sensors use 3V3 and common GND, with no 5 V lead connected to a GPIO or sensor.
- **DHT22 value is missing:** recheck VDD, DATA, GND, the DATA-to-3V3 pull-up, and the selected board pin. Leave NC open. A failed read skips that sample cycle.
- **Raspberry Pi GPIO imports fail:** install the GPIO packages for your Raspberry Pi OS release. See [Adafruit’s Blinka setup](https://learn.adafruit.com/circuitpython-on-raspberrypi-linux/installing-circuitpython-on-raspberry-pi) for the board-specific steps.
- **SW-420 always reads on or off:** confirm the module is a 3.3 V compatible digital breakout, DO/OUT is on the correct GPIO, and adjust the threshold potentiometer. Change the sketch's active level if the module is active LOW.
- **ESP32 vibration input does not respond:** this mapping uses GPIO34 as input-only and expects a digital DO signal; it cannot be configured as an output or use an internal pull resistor.
- **No dashboard data:** check the selected asset, server IP and port, same-network reachability, WebSocket path, and whether device ingest is enabled. Add the optional device token only when the server requires it.
- **Numbers look like sensor measurements:** confirm the stream says **Device demo**. Only temperature is measured; vibration is a switch proxy and voltage/current are example values.

## References

- [Raspberry Pi computer hardware documentation](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html) — GPIO header and electrical guidance.
- [Espressif ESP32-DevKitC V4 user guide](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html#header-block) — board pin tables, including IO34.
- [Arduino core’s NodeMCU pin definitions](https://github.com/esp8266/Arduino/blob/master/variants/nodemcu/pins_arduino.h) — the D2/GPIO4 and D6/GPIO12 aliases.
- [Adafruit DHT sensor wiring guide](https://learn.adafruit.com/dht/connecting-to-a-dhtxx-sensor) — bare sensor pins and DATA pull-up guidance.
- [Seeed Studio Grove SW-420](https://wiki.seeedstudio.com/Grove-Vibration_Sensor_SW-420/) — an example of a 3.3 V-compatible breakout with a documented LOW trigger.
