import React, { useState, useEffect, useId, useRef } from 'react';
import ActionButton from '../components/ActionButton.jsx';
import DeviceModeToggle from '../components/DeviceModeToggle.jsx';
import GuideIcon from '../components/Icon.jsx';
import Stepper, { Step } from '../components/react-bits/Stepper.jsx';
import './device-guide.css';

/* ══════════════════════════════════════════════════════════
   DATA
══════════════════════════════════════════════════════════ */
const DEVICES = [
  { id: 'rpi',     code: 'DEV-01', name: 'Raspberry Pi',       sub: 'Python + Blinka'  },
  { id: 'esp32',   code: 'DEV-02', name: 'ESP32',              sub: 'Arduino C++'      },
  { id: 'esp8266', code: 'DEV-03', name: 'NodeMCU ESP8266',    sub: 'ESP-12E · Arduino C++' },
];

const WIRING = {
  rpi: {
    device: 'Raspberry Pi (40-pin)',
    power: '3.3V',
    pins: [
      { kind: 'sw420', pin: 'Physical 11 · BCM GPIO17', connects: 'SW-420 DO / OUT', wireLabel: 'Solid' },
      { kind: 'dht', pin: 'Physical 7 · BCM GPIO4', connects: 'DHT22 DATA', wireLabel: 'Long dash' },
      { kind: 'vcc', pin: 'Physical 1 · 3V3', connects: 'VCC (both sensors)', wireLabel: 'Dash-dot' },
      { kind: 'gnd', pin: 'Physical 6 · GND', connects: 'GND (both sensors)', wireLabel: 'Dotted' },
    ],
  },
  esp32: {
    device: 'ESP32 DevKitC (classic ESP32)',
    power: '3.3V',
    note: 'GPIO34 is input-only and has no internal pull-up or pull-down. Use a breakout with a defined digital DO/OUT level.',
    pins: [
      { kind: 'sw420', pin: 'GPIO34 / IO34', connects: 'SW-420 DO / OUT', wireLabel: 'Solid' },
      { kind: 'dht', pin: 'GPIO21 / IO21', connects: 'DHT22 DATA', wireLabel: 'Long dash' },
      { kind: 'vcc', pin: '3V3', connects: 'VCC (both sensors)', wireLabel: 'Dash-dot' },
      { kind: 'gnd', pin: 'GND', connects: 'GND (both sensors)', wireLabel: 'Dotted' },
    ],
  },
  esp8266: {
    device: 'NodeMCU ESP8266 (ESP-12E)',
    power: '3.3V',
    note: 'Power the NodeMCU itself from its USB socket — the onboard regulator creates the 3.3V rail. Wire both sensors to the 3V3 pin only, never to USB/VIN 5V: ESP8266 GPIOs are 3.3V logic and 5V on a GPIO or the 3V3 pin can damage the board. This guide covers the NodeMCU development board only; a bare ESP8266 module has no regulator or USB and is out of scope.',
    pins: [
      { kind: 'sw420', pin: 'D6 / GPIO12', connects: 'SW-420 DO / OUT', wireLabel: 'Solid' },
      { kind: 'dht', pin: 'D2 / GPIO4', connects: 'DHT22 DATA', wireLabel: 'Long dash' },
      { kind: 'vcc', pin: '3V3', connects: 'VCC (both sensors)', wireLabel: 'Dash-dot' },
      { kind: 'gnd', pin: 'GND', connects: 'GND (both sensors)', wireLabel: 'Dotted' },
    ],
  },
};

const DEPS = {
  rpi: {
    lang: 'bash',
    code: `# One stack: Adafruit Blinka (CircuitPython hardware layer on Linux).
# adafruit-circuitpython-dht depends on Adafruit-Blinka and provides the
# "adafruit_dht" module used by the sketch (not the old discontinued DHT package).
# Install the GPIO bindings for your Raspberry Pi OS release.
sudo apt-get install python3-venv libgpiod-dev python3-libgpiod

# Raspberry Pi OS may refuse system-wide pip installs - use a venv if so:
python3 -m venv --system-site-packages ~/resilitwin-device
source ~/resilitwin-device/bin/activate
pip install websockets adafruit-circuitpython-dht

# Verify the board layer + DHT driver import (after wiring, on the Pi):
python3 -c "import board, adafruit_dht, digitalio; print('DHT pin:', board.D4)"`,
  },
  esp32: {
    lang: 'text',
    code: `Arduino IDE → Tools → Manage Libraries…

  - DHT sensor library        by Adafruit        (v1.4.6+)
  - ArduinoWebsockets         by Gil Maimon       (v0.5.3+)
  - ArduinoJson               by Benoit Blanchon  (v6.21+)

Board Manager → Search "esp32" → Install "esp32 by Espressif"
Board:  ESP32 Dev Module
Upload Speed:  921600`,
  },
  esp8266: {
    lang: 'text',
    code: `Arduino IDE → Tools → Manage Libraries…

  - DHT sensor library        by Adafruit        (v1.4.6+)
  - WebSockets                by Markus Sattler   (v2.4.0+)
  - ArduinoJson               by Benoit Blanchon  (v6.21+)

Board Manager → Search "esp8266" → Install "esp8266 by ESP8266 Community"
Board:  NodeMCU 1.0 (ESP-12E Module)  |  Upload Speed: 115200`,
  },
};

const CODE = {
  rpi: {
    lang: 'python',
    code: `# DEMO sketch — Raspberry Pi, one Blinka stack:
#   adafruit-circuitpython-dht (module "adafruit_dht") + digitalio + websockets.
# Temperature is a real DHT22 reading. SW-420 is a binary switch (proxy below).
# Voltage/current are invented SAMPLE values, not measurements.
# Payloads carry dataSource "device-demo"; the server stamps arrival time
# itself and derives status/anomaly from vibration, dropping bad samples.
import asyncio, json, random
import board
import digitalio
import adafruit_dht
import websockets

SERVER_URI = "ws://YOUR_PC_IP:3001"
DHT22 = adafruit_dht.DHT22(board.D4, use_pulseio=False)  # DHT22 data = GPIO4 (BCM)
vib_switch = digitalio.DigitalInOut(board.D17)           # SW-420 DO = GPIO17 (BCM)
SW420_ACTIVE_HIGH = True  # Set False if your module reports triggered as LOW
vib_switch.direction = digitalio.Direction.INPUT


async def stream_sensors():
    async with websockets.connect(SERVER_URI) as ws:
        print("Connected to Digital Twin server")
        while True:
            try:
                temperature = DHT22.temperature
            except RuntimeError:
                temperature = None
            if temperature is None:
                # Failed / not-ready read: send nothing this cycle.
                # (0.0 C is a valid reading and is never treated as missing.)
                print("DHT22 read failed - skipping sample")
                await asyncio.sleep(2.5)
                continue

            triggered = vib_switch.value == SW420_ACTIVE_HIGH
            vibration = 1.0 if triggered else 0.2  # switch-state PROXY, not measured vibration
            payload = {
                "vibration": vibration,
                "temperature": round(temperature, 1),
                "voltage": round(random.uniform(218, 235), 1),  # SAMPLE - not measured
                "current": round(random.uniform(9, 14), 1),      # SAMPLE - not measured
                "rul": round(max(0.0, 100.0 - vibration * 10.0), 1),  # demo index from the proxy
                "source": "raspberry-pi",
                "dataSource": "device-demo",
            }
            await ws.send(json.dumps(payload))
            print(f"Sent: vib_proxy={vibration:.1f} triggered={triggered} temp={temperature:.1f}C")
            await asyncio.sleep(2.5)


asyncio.run(stream_sensors())`,
  },
  esp32: {
    lang: 'cpp',
    code: `// DEMO sketch — ESP32 Dev Module (Arduino).
// Temperature is a real DHT22 reading. SW-420 is a binary switch (proxy below).
// Voltage/current are invented SAMPLE values, not measurements.
// Payloads carry dataSource "device-demo"; the server stamps arrival time
// itself and derives status/anomaly from vibration, dropping bad samples.
#include <WiFi.h>
#include <ArduinoWebsockets.h>
#include <ArduinoJson.h>
#include <DHT.h>

const char* WIFI_SSID = "YOUR_WIFI";
const char* WIFI_PASS = "YOUR_PASSWORD";
const char* SERVER    = "ws://YOUR_PC_IP:3001";

#define DHT_PIN  21
#define VIB_PIN  34
#define DHT_TYPE DHT22
const bool SW420_ACTIVE_HIGH = true; // Set false if DO is LOW when triggered

DHT dht(DHT_PIN, DHT_TYPE);
using namespace websockets;
WebsocketsClient client;
bool wsConnected = false;

void setup() {
  Serial.begin(115200);
  pinMode(VIB_PIN, INPUT);
  dht.begin();
  delay(2000);  // DHT warmup

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println();
  Serial.println("WiFi connected: " + WiFi.localIP().toString());

  client.onMessage([](WebsocketsMessage msg) {});
  client.onEvent([](WebsocketsEvent ev, String data) {
    wsConnected = (ev == WebsocketsEvent::ConnectionOpened);
  });
  wsConnected = client.connect(SERVER);
  if (wsConnected) Serial.println("WebSocket connected to Digital Twin");
}

void loop() {
  client.poll();
  static unsigned long lastAttempt = 0;
  if (millis() - lastAttempt < 2500) return;
  lastAttempt = millis();
  lastSend = millis();

  if (!wsConnected) { wsConnected = client.connect(SERVER); return; }

  float temp = dht.readTemperature();
  if (isnan(temp)) {
    Serial.println("DHT22 read failed - skipping sample");
    return;  // send nothing this cycle; never invent a temperature
  }
  bool triggered = digitalRead(VIB_PIN) == HIGH;
  float vib = triggered ? 1.0f : 0.2f;  // switch-state PROXY, not measured vibration
  float sampleVolt = 218.0f + random(0, 170) / 10.0f;  // SAMPLE - not measured
  float sampleCurr = 9.0f   + random(0,  50) / 10.0f;  // SAMPLE - not measured
  float rul = max(0.0f, 100.0f - vib * 10.0f);  // demo index from the proxy

  StaticJsonDocument<256> doc;
  doc["vibration"]   = serialized(String(vib, 3));
  doc["temperature"] = temp;
  doc["voltage"]     = serialized(String(sampleVolt, 1));
  doc["current"]     = serialized(String(sampleCurr, 2));
  doc["rul"]         = (int)rul;
  doc["source"]      = "esp32";
  doc["dataSource"]  = "device-demo";

  String out; serializeJson(doc, out);
  client.send(out);
  Serial.printf("Sent: vib_proxy=%.2f triggered=%d temp=%.1f", vib, triggered ? 1 : 0, temp);
  Serial.println();
}`,
  },
  esp8266: {
    lang: 'cpp',
    code: `// DEMO sketch — NodeMCU 1.0 (ESP-12E Module), ESP8266 board only.
// No separate Arduino board and no serial bridge: this board does WiFi itself.
// ESP8266 pin numbers in Arduino are GPIO numbers. NodeMCU silkscreen labels
// differ: GPIO4 is labelled D2, GPIO12 is labelled D6 (see wiring table).
// Temperature is a real DHT22 reading. SW-420 is a binary switch (proxy below).
// Voltage/current are invented SAMPLE values, not measurements.
// Payloads carry dataSource "device-demo"; the server stamps arrival time
// itself and derives status/anomaly from vibration, dropping bad samples.
#include <ESP8266WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

const char* WIFI_SSID  = "YOUR_WIFI";
const char* WIFI_PASS  = "YOUR_PASSWORD";
const char* SERVER_IP  = "YOUR_PC_IP";
const int   SERVER_PORT = 3001;

#define DHT_PIN  4    // GPIO4 = NodeMCU label D2
#define VIB_PIN  12   // GPIO12 = NodeMCU label D6
#define DHT_TYPE DHT22
const bool SW420_ACTIVE_HIGH = true; // Set false if DO is LOW when triggered

DHT dht(DHT_PIN, DHT_TYPE);
WebSocketsClient ws;
bool wsConnected = false;

void wsEvent(WStype_t type, uint8_t* payload, size_t len) {
  switch (type) {
    case WStype_CONNECTED:    wsConnected = true;  Serial.println("WS Connected");    break;
    case WStype_DISCONNECTED: wsConnected = false; Serial.println("WS Disconnected"); break;
    default: break;
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(VIB_PIN, INPUT);
  dht.begin();
  delay(2000);  // DHT warmup

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println();
  Serial.println("WiFi IP: " + WiFi.localIP().toString());

  ws.begin(SERVER_IP, SERVER_PORT, "/");
  ws.onEvent(wsEvent);
  ws.setReconnectInterval(3000);
}

void loop() {
  ws.loop();
  static unsigned long lastAttempt = 0;
  if (millis() - lastAttempt < 2500 || !wsConnected) return;
  lastAttempt = millis();

  float temp = dht.readTemperature();
  if (isnan(temp)) {
    Serial.println("DHT22 read failed - skipping sample");
    return;  // send nothing this cycle; never invent a temperature
  }
  bool triggered = digitalRead(VIB_PIN) == HIGH;
  float vib = triggered ? 1.0f : 0.2f;  // switch-state PROXY, not measured vibration
  float sampleVolt = 218.0f + random(0, 170) / 10.0f;  // SAMPLE - not measured
  float sampleCurr = 9.0f   + random(0,  50) / 10.0f;  // SAMPLE - not measured
  float rul = max(0.0f, 100.0f - vib * 10.0f);  // demo index from the proxy

  StaticJsonDocument<256> doc;
  doc["vibration"]   = serialized(String(vib, 3));
  doc["temperature"] = temp;
  doc["voltage"]     = serialized(String(sampleVolt, 1));
  doc["current"]     = serialized(String(sampleCurr, 2));
  doc["rul"]         = (int)rul;
  doc["source"]      = "nodemcu-esp8266";
  doc["dataSource"]  = "device-demo";

  String out; serializeJson(doc, out);
  ws.sendTXT(out);
  Serial.printf("Sent: vib_proxy=%.2f triggered=%d temp=%.1f", vib, triggered ? 1 : 0, temp);
  Serial.println();
}`,
  },
};

const SETUP_STEPS = [
  { n: '01', title: 'Find your PC\'s local IP',   cmd: 'ipconfig',              note: 'Windows → IPv4 Address   |   Mac/Linux → ifconfig or ip addr' },
  { n: '02', title: 'Replace YOUR_PC_IP in code', cmd: null,                    note: 'Copying from this page fills in /ws?machine=<asset> (for example ws://192.168.1.42:3001/ws?machine=Motor%20MK7). Append &token=YOUR_DEVICE_TOKEN only if device ingest requires one.' },
  { n: '03', title: 'Same LAN check',              cmd: null,                    note: 'Put the PC and device on the same local network. ESP32/ESP8266 boards use 2.4 GHz WiFi; keep the router, PC, and board on the LAN.' },
  { n: '04', title: 'Flash code to device',        cmd: null,                    note: 'ESP boards: open Serial Monitor at 115200 baud. Raspberry Pi: run the sketch in a terminal and watch its printed output.' },
  { n: '05', title: 'Enable live device mode',     cmd: null,                    note: 'Use the Live device mode switch at the top of this section or in Settings → Data source. The left navbar (Devices / Settings) only changes page — it has no mode switch.' },
];

/* Five-step sequence navigation (React Bits Stepper, navigation mode).
   hrefs are the existing section anchors — every instruction stays on the
   page; the stepper only moves the viewport and reports the active step. */
const GUIDE_STEPS = [
  { href: '#dg-choose-board', label: 'Choose board' },
  { href: '#dg-wire', label: 'Wire sensors' },
  { href: '#dg-install', label: 'Install libraries' },
  { href: '#dg-sketch', label: 'Edit & flash sketch' },
  { href: '#dg-go-live', label: 'Go live & verify' },
];

const FAQ = [
  { q: 'Dashboard not updating?',           a: 'From another device on the LAN, open http://YOUR_PC_IP:3001/health using the PC’s actual LAN address. If it does not respond, check that the server is running and that your firewall allows Node.js or port 3001 on the private LAN.' },
  { q: 'ESP32 not connecting to WiFi?',     a: 'The classic ESP32 uses 2.4 GHz Wi-Fi. Confirm the SSID and password, check that any quotes or backslashes in them are escaped in the sketch’s C++ strings, and look for the board’s IP in Serial Monitor.' },
  { q: 'NodeMCU ESP8266 (DEV-03) won\'t boot?', a: 'This guide covers the NodeMCU ESP-12E development board only. Disconnect power and check the common ground and both 3.3 V sensor connections before reconnecting USB. Do not connect 5 V to GPIO, 3V3, or either sensor rail.' },
  { q: 'Temperature reading NaN / skipped?',  a: 'The sketches send nothing for that cycle instead of inventing a temperature — a 0.0 °C reading is valid and sent. Power the board, allow warmup, verify VDD/VCC, GND, and DATA labels, and wait at least 2.5 seconds between DHT22 attempts. Bare DHT22 data needs a 10 kΩ pull-up to 3V3 unless the labelled module already supplies it. Do not connect the bare sensor NC pin.' },
  { q: 'WebSocket connection refused?',     a: 'Use ws://192.168.x.x:3001 — not ws://localhost:3001. "localhost" refers to the device itself, not your PC. Confirm the server is running with "npm run dev" from the repository root (API and WebSocket on port 3001).' },
  { q: 'Data looks wrong / random values?', a: 'By design in these demo sketches: voltage/current are random SAMPLE values and SW-420 contributes only a binary switch state mapped to a proxy number — the dashboard labels this stream "Device demo". Only temperature is a live DHT22 reading. Verify wiring matches the pin table; SW-420 sensitivity can be adjusted with its onboard potentiometer, but that changes switch timing, not a calibrated vibration measurement.' },
];

/* ══════════════════════════════════════════════════════════
   SUB-COMPONENTS
══════════════════════════════════════════════════════════ */
/* Authored device identity plates — original stroke drawings of each
   board family with its header, silicon, ports and mounting holes. */
function DevicePlate({ id }) {
  const pinRow = (count, x0, y, dx, w = 9, h = 12) => Array.from({ length: count }, (_, i) => (
    <rect key={i} x={x0 + i * dx} y={y} width={w} height={h} />
  ));
  const sidePins = (xs, y0, count) => Array.from({ length: count }, (_, i) => (
    <g key={i}>
      <rect x={xs[0]} y={y0 + i * 11} width="10" height="5" />
      <rect x={xs[1]} y={y0 + i * 11} width="10" height="5" />
    </g>
  ));
  const holes = [[28, 44], [212, 44], [28, 120], [212, 120]];

  if (id === 'esp32') {
    return (
      <svg className="dg-plate-svg" viewBox="0 0 240 150" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false">
        <rect x="88" y="12" width="64" height="126" rx="6" />
        {sidePins([78, 152], 52, 7)}
        <path className="dg-plate-accent" d="M104 36l6-9 6 9 6-9 6 9" />
        <rect x="102" y="48" width="36" height="46" />
        <rect x="109" y="56" width="22" height="30" />
        <rect className="dg-plate-accent" x="112" y="112" width="16" height="10" />
        <circle cx="120" cy="132" r="2" fill="currentColor" />
        <text className="dg-plate-text" x="120" y="106" textAnchor="middle">ESP32</text>
      </svg>
    );
  }
  if (id === 'esp8266') {
    return (
      <svg className="dg-plate-svg" viewBox="0 0 240 150" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false">
        <rect x="72" y="14" width="96" height="122" rx="6" />
        {sidePins([62, 168], 38, 6)}
        <rect x="88" y="26" width="64" height="42" />
        <path className="dg-plate-accent" d="M104 42l6-9 6 9 6-9 6 9" />
        <rect x="104" y="46" width="32" height="10" />
        <circle cx="96" cy="84" r="7" />
        <rect x="118" y="78" width="26" height="12" />
        <rect className="dg-plate-accent" x="106" y="118" width="28" height="12" />
        <text className="dg-plate-text" x="120" y="108" textAnchor="middle">DEV-03</text>
      </svg>
    );
  }
  return (
    <svg className="dg-plate-svg" viewBox="0 0 240 150" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false">
      <rect x="18" y="36" width="204" height="96" rx="6" />
      {pinRow(10, 36, 26, 17)}
      <rect x="86" y="64" width="54" height="42" />
      <rect x="96" y="74" width="34" height="22" />
      <rect x="196" y="52" width="20" height="26" />
      <rect x="196" y="84" width="20" height="18" />
      <rect x="58" y="112" width="26" height="14" />
      <rect x="92" y="112" width="18" height="14" />
      <circle className="dg-plate-accent" cx="52" cy="92" r="11" />
      <path className="dg-plate-accent" d="M46 92h12M52 86v12" />
      {holes.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />)}
      <text className="dg-plate-text" x="32" y="58">DEV-01</text>
    </svg>
  );
}

function StatusMarker({ deviceStatus, liveMode }) {
  const key = deviceStatus === 'connected' ? 'accent'
    : deviceStatus === 'disconnected' ? 'critical'
    : liveMode ? 'warning' : 'muted';
  return <span className={`dg-marker${key !== 'muted' ? ` dg-marker--${key}` : ''}`} aria-hidden="true" />;
}

function CopyButton({ text, label = 'Copy' }) {
  const [state, setState] = useState('idle'); // idle | copied | failed
  const timerRef = useRef(null);
  const safeText = typeof text === 'string' ? text : '';

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const flash = (next) => {
    setState(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setState('idle'), 2000);
  };

  const handleCopy = async () => {
    if (!safeText) return; // Never claim a copy that had nothing to copy.
    let ok = false;
    try {
      await navigator.clipboard.writeText(safeText);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = safeText;
        ta.style.position = 'absolute';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    flash(ok ? 'copied' : 'failed');
  };

  if (!safeText) {
    return (
      <ActionButton className="dg-copy" disabled aria-disabled="true">
        <GuideIcon name="copy" size={14} /> No snippet to copy
      </ActionButton>
    );
  }

  return (
    <ActionButton className={`dg-copy ${state === 'copied' ? 'is-done' : ''} ${state === 'failed' ? 'is-failed' : ''}`}
      onClick={handleCopy} aria-live="polite">
      <GuideIcon name={state === 'copied' ? 'check' : 'copy'} size={14} />
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}
    </ActionButton>
  );
}

function CodeBlock({ code, lang, label, artwork = 'code' }) {
  const safeCode = typeof code === 'string' ? code : '';
  const usable = safeCode.trim().length > 0;
  return (
    <figure className="dg-code">
      <figcaption className="dg-code-head">
        <span className="dg-code-art" aria-hidden="true">
          {artwork === 'terminal'
            ? <GuideIcon name="terminal" size={18} />
            : <GuideIcon name="code" size={18} />}
        </span>
        <span className="dg-code-lang">{lang}</span>
        {label && <span className="dg-code-label">{label}</span>}
        <CopyButton text={usable ? safeCode : ''} label="Copy code" />
      </figcaption>
      {usable ? (
        <div className="dg-code-scroll" role="region" tabIndex={0} aria-label={`${label ?? lang} code`}>
          <pre><code>{safeCode}</code></pre>
        </div>
      ) : (
        <p className="dg-code-empty" role="status">
          <GuideIcon name="info" size={15} /> Snippet unavailable for this board — nothing to copy.
        </p>
      )}
    </figure>
  );
}

function AccordionItem({ q, a }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className={`dg-faq-item ${open ? 'is-open' : ''}`}>
      <h3 className="dg-faq-title">
        <button
          type="button"
          className="dg-faq-head"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          id={`${panelId}-button`}
        >
          <span className="dg-faq-q">{q}</span>
          <GuideIcon name="down" size={16} className="dg-faq-chevron" />
        </button>
      </h3>
      <div className="dg-faq-body" id={panelId} role="region" aria-labelledby={`${panelId}-button`} hidden={!open}>
        <div className="dg-faq-body-inner">
          <div className="dg-faq-answer">{a}</div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ n, title, note }) {
  return (
    <>
      <div className="dg-section-head">
        <span className="dg-section-index">{n}</span>
        <h2 className="dg-section-title">{title}</h2>
        <span className="dg-section-rule" aria-hidden="true" />
      </div>
      {note && <p className="dg-section-note">{note}</p>}
    </>
  );
}

/* Routing diagram: an SVG route from each board pin to its sensor.
   Supply pins run to two SEPARATE rails (VCC and GND are never joined).
   Layout only — the pin table below remains the wiring authority. */
const WIRING_MODULES = [
  { kind: 'sw420', label: 'SW-420', signal: 'DO / OUT', power: 'VCC', y: 53 },
  { kind: 'dht', label: 'DHT22', signal: 'DATA', power: 'VDD', y: 125 },
];
const WIRING_RAILS = {
  vcc: { x: 678, portOffset: 18 },
  gnd: { x: 702, portOffset: 43 },
};

function WiringDiagram({ wiring }) {
  const rowY = (index) => 108 + index * 42;
  const summary = `${wiring.device} wiring: ${wiring.pins.map(pin => `${pin.pin} to ${pin.connects}`).join('; ')}. VCC and GND are separate rails. Dots mark connections; a gap at a crossing means no connection.`;

  return (
    <div className="dg-wire-scroll" role="region" tabIndex={0} aria-label={`Wiring diagram for ${wiring.device} — scrolls horizontally on small screens`}>
      <svg className="dg-wire-svg" viewBox="0 0 720 304" role="img" aria-label={summary} focusable="false">
        <rect className="dg-wire-board" x="24" y="34" width="252" height="220" rx="6" />
        <text className="dg-wire-title" x="44" y="62">{wiring.device}</text>
        <text className="dg-wire-sub" x="44" y="81">Sensor supply {wiring.power}</text>

        {wiring.pins.map(({ kind, pin }, index) => {
          const y = rowY(index);
          const rail = WIRING_RAILS[kind];
          const module = WIRING_MODULES.find(item => item.kind === kind);
          const d = rail
            ? `M276 ${y} H${rail.x} V${WIRING_MODULES[0].y + rail.portOffset}`
            : `M276 ${y} H374 V${module.y + 36} H488`;
          return (
            <g key={kind}>
              <text className="dg-wire-pin-label" x="44" y={y + 4}>{pin}</text>
              <path className={`dg-wire-route dg-wire-route--${kind}`} d={d} />
              <circle className="dg-wire-dot" cx="276" cy={y} r="4" />
            </g>
          );
        })}

        <text className="dg-wire-stub" x={WIRING_RAILS.vcc.x} y="30" textAnchor="end">VCC rail</text>
        <text className="dg-wire-stub" x={WIRING_RAILS.gnd.x} y="46" textAnchor="end">GND rail</text>
        {WIRING_MODULES.map(({ kind, label, signal, power, y }) => {
          const vccY = y + WIRING_RAILS.vcc.portOffset;
          const gndY = y + WIRING_RAILS.gnd.portOffset;
          return (
            <g key={kind}>
              <rect className="dg-wire-module" x="488" y={y} width="176" height="59" rx="6" />
              <text className="dg-wire-mod-title" x="504" y={y + 21}>{label}</text>
              <text className="dg-wire-sub" x="504" y={y + 40}>{signal}</text>
              <text className="dg-wire-sub" x="651" y={vccY + 4} textAnchor="end">{power}</text>
              <text className="dg-wire-sub" x="651" y={gndY + 4} textAnchor="end">GND</text>
              <path className="dg-wire-route dg-wire-route--vcc" d={`M664 ${vccY} H${WIRING_RAILS.vcc.x}`} />
              {/* The gap lets the GND branch cross the VCC rail without a junction. */}
              <path className="dg-wire-route dg-wire-route--gnd"
                d={`M664 ${gndY} H${WIRING_RAILS.vcc.x - 4} M${WIRING_RAILS.vcc.x + 4} ${gndY} H${WIRING_RAILS.gnd.x}`} />
              <circle className="dg-wire-dot" cx="488" cy={y + 36} r="3" />
              <circle className="dg-wire-dot" cx="664" cy={vccY} r="3" />
              <circle className="dg-wire-dot" cx="664" cy={gndY} r="3" />
              <circle className="dg-wire-dot" cx={WIRING_RAILS.vcc.x} cy={vccY} r="3" />
              <circle className="dg-wire-dot" cx={WIRING_RAILS.gnd.x} cy={gndY} r="3" />
            </g>
          );
        })}
        <text className="dg-wire-sub" x="24" y="275">Separate VCC and GND. Dots connect wires; gaps indicate crossings without a connection.</text>
        <text className="dg-wire-sub" x="24" y="291">DHT22: Add 10 kΩ between DATA and 3V3 unless the breakout already has a pull-up.</text>
      </svg>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
   Optional props (the App shell owns the state):
     machine          — currently assigned machine name
     liveMode         — boolean, true when device ingest ("Live device mode")
                        is enabled via the Devices page switch or Settings
     deviceStatus     — 'simulation' | 'connected' | 'disconnected'
     onToggleLiveMode — when supplied, renders the mode switch in "Go live & verify"
     modeBusy         — disables that switch while a mode change is in flight
   Every prop is optional: with none supplied the read-out strip
   falls back to "not reported" wording and step 05 points to the
   Settings switch (there is no mode switch in the navbar).
══════════════════════════════════════════════════════════ */
export default function ConnectDevice({ deviceStatus, liveMode, machine, onToggleLiveMode, modeBusy } = {}) {
  const modeControlId = useId();
  const [device, setDevice] = useState('rpi');
  const tabRefs = useRef([]);
  const wiring = WIRING[device] ?? WIRING.rpi;
  const deps = DEPS[device] ?? DEPS.rpi;
  const code = CODE[device] ?? CODE.rpi;
  const selected = DEVICES.find(d => d.id === device) ?? DEVICES[0];
  const selectedIndex = Math.max(0, DEVICES.findIndex(d => d.id === selected.id));

  /* Sequence stepper: controlled by the URL hash + scroll position so deep
     links and manual scrolling both set the active step. Clicking a segment
     is a real anchor (native fragment jump); this only mirrors the state. */
  const [activeGuideStep, setActiveGuideStep] = useState(() => {
    const index = GUIDE_STEPS.findIndex(s => s.href === (typeof window !== 'undefined' ? window.location.hash : ''));
    return index >= 0 ? index + 1 : 1;
  });

  useEffect(() => {
    const syncFromHash = () => {
      const index = GUIDE_STEPS.findIndex(s => s.href === window.location.hash);
      if (index >= 0) setActiveGuideStep(index + 1);
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    const sections = GUIDE_STEPS
      .map(s => document.getElementById(s.href.slice(1)))
      .filter(Boolean);
    if (!('IntersectionObserver' in window) || sections.length === 0) {
      return () => window.removeEventListener('hashchange', syncFromHash);
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const index = GUIDE_STEPS.findIndex(s => s.href === `#${entry.target.id}`);
        if (index >= 0) setActiveGuideStep(index + 1);
      });
    }, { rootMargin: '-72px 0px -60% 0px', threshold: 0 });
    sections.forEach(s => observer.observe(s));
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      observer.disconnect();
    };
  }, []);

  const selectDevice = (index, focus = false) => {
    const next = DEVICES[index];
    if (!next) return;
    setDevice(next.id);
    if (focus) tabRefs.current[index]?.focus();
  };

  const onTabKeyDown = (event) => {
    const last = DEVICES.length - 1;
    let next = null;
    if (event.key === 'ArrowRight') next = (selectedIndex + 1) % DEVICES.length;
    else if (event.key === 'ArrowLeft') next = (selectedIndex - 1 + DEVICES.length) % DEVICES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    if (next === null) return;
    event.preventDefault();
    selectDevice(next, true);
  };
  const socketPath = `/ws?machine=${encodeURIComponent(machine ?? 'Motor MK7')}`;
  const firmware = typeof code?.code === 'string'
    ? code.code.replace('ws://YOUR_PC_IP:3001', `ws://YOUR_PC_IP:3001${socketPath}`)
      .replace('ws.begin(SERVER_IP, SERVER_PORT, "/")', `ws.begin(SERVER_IP, SERVER_PORT, "${socketPath}")`)
    : '';

  const modeLabel = liveMode === undefined ? 'Not reported' : liveMode ? 'Device ingest enabled' : 'Simulation';
  const modeSub = modeBusy
    ? 'Switching data source…'
    : liveMode === undefined
      ? 'Mode controls in server setup'
      : liveMode ? 'Receiving device samples when available' : 'Synthetic sensor data';
  const linkLabel = deviceStatus === 'connected' ? 'Live device connected'
    : deviceStatus === 'simulation' ? 'Simulation running'
    : deviceStatus === 'disconnected' ? 'Waiting for device'
    : 'Not reported';
  const linkSub = deviceStatus ? `status: ${deviceStatus}` : 'no link report yet';

  return (
    <div className="dg-page">

      {/* ── Orient: current target + link state ── */}
      <section className="dg-orient" aria-label="Setup target and current device state">
        <div className="dg-orient-copy">
          <p className="dg-kicker"><GuideIcon name="device" size={14} /> Resilitwin — Device setup</p>
          <h1 className="dg-title">{machine ? `Connect a device to ${machine}` : 'Connect a device'}</h1>
          <p className="dg-lede">
            Wire a <strong>SW-420 vibration switch</strong> and a <strong>DHT22 temperature
            sensor</strong> to the board you choose below, then work through the steps in
            order. The device sends JSON payloads — about one attempt a second — over
            WebSocket to this server on <strong>port 3001</strong>, and the dashboard
            updates live as they arrive.
          </p>
        </div>
          <div className="dg-readout" aria-label="Current workspace link">
            <div className="dg-readout-cell">
              <span className="dg-readout-label">Assigned machine</span>
              <span className="dg-readout-value">{machine ?? 'Not reported'}</span>
              <span className="dg-readout-sub">{machine ? 'selected in workspace' : 'machine selector in top bar'}</span>
            </div>
            <div className="dg-readout-cell">
              <span className="dg-readout-label">Data source</span>
              <span className="dg-readout-value">
                <StatusMarker deviceStatus={deviceStatus} liveMode={liveMode} />
                {modeLabel}
              </span>
              <span className="dg-readout-sub">{modeSub}</span>
            </div>
            <div className="dg-readout-cell">
              <span className="dg-readout-label">Device link</span>
              <span className="dg-readout-value">{linkLabel}</span>
              <span className="dg-readout-sub">{linkSub}</span>
            </div>
          </div>
      </section>

      {/* ── Setup sequence (React Bits Stepper, compact navigation variant) ──
          Not a wizard: no pane/footer, every section stays mounted below.
          Segments are the same fragment anchors as before; Tab reaches each,
          Enter follows it, ←/→/Home/End move between steps. */}
      <nav className="dg-sequence" aria-label="Setup sequence">
        <Stepper
          navigation
          className="dg-stepper-nav"
          step={activeGuideStep}
          onStepChange={setActiveGuideStep}
          showFooter={false}
          frame={false}
          width="100%"
          radius={2}
          indicator="numbers"
          orientation="horizontal"
          linear={false}
          style={{
            '--stepper-well': 'var(--dg-bg)',
            '--stepper-tile': 'var(--dg-raised)',
            '--stepper-tile-edge': 'var(--dg-line)',
            '--stepper-tile-highlight': 'transparent',
            '--stepper-tile-shadow': 'none',
            '--stepper-track': 'var(--dg-line)',
            '--stepper-ink': 'var(--dg-text)',
            '--stepper-muted': 'var(--dg-muted)',
            '--stepper-faint': 'var(--dg-line)',
            '--stepper-ring': 'var(--dg-accent)',
            '--stepper-solid': 'var(--dg-accent)',
            '--stepper-solid-ink': 'var(--dg-bg)',
            '--stepper-hover-fill': 'var(--dg-raised)',
            '--stepper-hover': 'none',
            '--stepper-solid-hover': 'brightness(0.9)',
            '--stepper-press': 'brightness(0.92)'
          }}
        >
          {GUIDE_STEPS.map(s => <Step key={s.href} title={s.label} href={s.href} />)}
        </Stepper>
      </nav>

      {/* ── 01 Device tabs ── */}
      <section className="dg-section" id="dg-choose-board" aria-label="Device selection">
        <SectionHeader
          n="01"
          title="Choose your board"
          note="Pick the board wired to the sensors. Its wiring, libraries and sketch fill the work area below — the payload the server expects does not change. Use the left and right arrow keys to move between boards."
        />
        <div className="dg-device-tabs" role="tablist" aria-label="Choose a device" onKeyDown={onTabKeyDown}>
          {DEVICES.map((d, i) => {
            const isActive = device === d.id;
            return (
              <button
                key={d.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                type="button"
                role="tab"
                id={`dg-tab-${d.id}`}
                aria-selected={isActive}
                aria-controls="dg-device-panel"
                tabIndex={isActive ? 0 : -1}
                className={`dg-device-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => selectDevice(i)}
              >
                <span className="dg-device-tab-top">
                  <span className="dg-device-code">{d.code}</span>
                  <span className="dg-device-state">{isActive ? 'Selected' : 'Not selected'}</span>
                </span>
                <DevicePlate id={d.id} />
                <span className="dg-device-name">{d.name}</span>
                <span className="dg-device-sub">{d.sub}</span>
                <span className="dg-device-meta">
                  <span>Sensors {WIRING[d.id].power}</span>
                  <span>Port 3001</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div role="tabpanel" id="dg-device-panel" aria-labelledby={`dg-tab-${selected.id}`} className="dg-workarea">
        <div className="dg-workarea-head">
          <span className="dg-workarea-title">
            <GuideIcon name="board" size={16} />
            <span>{selected.code} — {selected.name} work area</span>
          </span>
          <span className="dg-workarea-meta">{selected.sub} · Sensors {wiring.power} · WS JSON · Port 3001</span>
          <span className="dg-workarea-target">
            Target {machine ?? 'Not reported'}:&nbsp;
            <code>ws://YOUR_PC_IP:3001{socketPath}</code>
          </span>
        </div>

      {/* ── 02 Wiring (inside the board work area) ── */}
      <section className="dg-section dg-section--panel" id="dg-wire" aria-label="Wiring guide">
        <SectionHeader
          n="02"
          title={`Wiring guide — ${wiring.device}`}
          note={`Disconnect board power before wiring. Match the pin table and verify the sensor labels before reconnecting power.${wiring.note ? ` ${wiring.note}` : ''}`}
        />
        <div className="dg-plate">
          <div className="dg-plate-head">
            <span className="dg-plate-head-name"><GuideIcon name="plug" size={15} /> <strong>{wiring.device}</strong> — sensor plate</span>
            <span>Sensors {wiring.power}</span>
          </div>
          <WiringDiagram wiring={wiring} />
        </div>

        <ul className="dg-wiring-notes">
          <li><strong>Power:</strong> Verify both sensors are rated for 3.3 V. Supply both from 3V3 and use common GND. Do not connect either sensor to VIN or 5 V.</li>
          <li><strong>DHT22:</strong> On a bare sensor with its grille facing you and pins down, the pins are VDD, DATA, NC, and GND from left to right. Leave NC unwired and add a <strong>10 kΩ pull-up from DATA to 3V3</strong>. On a labelled breakout, follow its labels and omit the external pull-up only if it already includes one.</li>
          <li><strong>SW-420:</strong> Connect DO/OUT and leave AO unwired. After verifying the breakout’s trigger polarity, set <code className="dg-inline-code">SW420_ACTIVE_HIGH</code> to true for HIGH or false for LOW in the sketch.</li>
        </ul>

        <div className="dg-table-wrap" role="region" tabIndex={0} aria-label="Sensor wiring pin table">
          <table className="dg-table">
            <caption className="dg-visually-hidden">Pin connections for {wiring.device}. Sensor supply is {wiring.power}; VCC and GND are separate rails.</caption>
            <thead>
              <tr><th scope="col">Pin</th><th scope="col">Connects to</th><th scope="col">Wire</th></tr>
            </thead>
            <tbody>
              {wiring.pins.map((p, i) => (
                <tr key={i}>
                  <td><span className="dg-pin-code">{p.pin}</span></td>
                  <td>{p.connects}</td>
                  <td>
                    <span className={`dg-wire-swatch dg-wire-swatch--${p.kind}`} aria-hidden="true" />
                    {p.wireLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── 03 Dependencies ── */}
      <section className="dg-section dg-section--panel" id="dg-install" aria-label="Install dependencies">
        <SectionHeader
          n="03"
          title="Install libraries"
          note="Run the install commands for the selected board, then open the firmware sketch below."
        />
        <CodeBlock code={deps.code} lang={deps.lang} label="Install" artwork="terminal" />
      </section>

      {/* ── 04 Device code ── */}
      <section className="dg-section dg-section--panel" id="dg-sketch" aria-label="Device code">
        <SectionHeader n="04" title={`Edit & flash the sketch — ${selected.name}`} />
        <div className="dg-hint">
          <GuideIcon name="info" size={15} className="dg-hint-icon" />
          <span>
            Replace <code className="dg-inline-code">YOUR_PC_IP</code>,{' '}
            <code className="dg-inline-code">YOUR_WIFI</code>, and{' '}
            <code className="dg-inline-code">YOUR_PASSWORD</code> where present. The sketch targets {machine ?? 'Motor MK7'}.
            If ingest requires a device token, append <code className="dg-inline-code">&amp;token=YOUR_DEVICE_TOKEN</code> to the socket URL or path.
          </span>
        </div>
        <div className="dg-hint dg-hint--plain">Demo provenance: these sketches mark every payload dataSource &ldquo;device-demo&rdquo;, so the dashboard labels the stream a prototype stream. Temperature is the live DHT22 reading (a failed DHT read sends nothing that cycle). SW-420 gives only a binary switch state and voltage/current are random sample values — none of those three is a calibrated measurement.</div>
        <CodeBlock code={firmware} lang={code.lang} label="Device demo sketch" artwork="code" />
        <p className="dg-panel-note">
          <GuideIcon name="external" size={14} /> After flashing (or running the Pi sketch), watch the terminal / serial output for the connection message before enabling live device mode.
        </p>
      </section>
      </div>{/* /dg-device-panel */}

      {/* ── 05 Go live: mode switch, setup timeline, verify ── */}
      <section className="dg-section" id="dg-go-live" aria-label="Go live and verify">
        <SectionHeader
          n="05"
          title="Go live & verify"
          note="Set the PC's IP in the sketch, put the device on the same network, flash it, then enable live device mode here. Work through the steps in order."
        />
        <div className="dg-callout">
          <span className="dg-callout-art" aria-hidden="true"><GuideIcon name="settings" size={19} /></span>
          <div className="dg-callout-body">
            <p>
              The server automatically handles both <strong>simulation mode</strong> (demo data)
              and <strong>live device mode</strong> (incoming device data). Enable live device mode
              {onToggleLiveMode ? ' with the switch below or' : ''} in <strong>Settings → Data source</strong> —
              the Devices/Settings navbar items only change page.
            </p>
            {onToggleLiveMode && (
              <div className="dg-mode-control">
                <div className="dg-mode-control-copy">
                  <span id={`${modeControlId}-label`} className="dg-mode-control-label">Live device mode</span>
                  <span id={`${modeControlId}-status`} className="dg-mode-control-status" role="status">
                    {modeBusy ? 'Switching data source' : liveMode ? 'Live device active' : 'Simulation mode'}
                  </span>
                </div>
                <DeviceModeToggle
                  liveMode={liveMode}
                  modeBusy={modeBusy}
                  onToggleLiveMode={onToggleLiveMode}
                  ariaLabelledBy={`${modeControlId}-label`}
                  ariaDescribedBy={`${modeControlId}-status`}
                />
              </div>
            )}
          </div>
        </div>
        <ol className="dg-timeline">
          {SETUP_STEPS.map((s, i) => (
            <li key={s.n} className="dg-timeline-step">
              <span className="dg-timeline-node" aria-hidden="true">{s.n}</span>
              <div className="dg-timeline-card">
                <div className="dg-timeline-step-label">Step {i + 1} of {SETUP_STEPS.length}</div>
                <div className="dg-step-title">{s.title}</div>
                {s.cmd && (
                  <div className="dg-cmd-row">
                    <GuideIcon name="terminal" size={15} className="dg-cmd-icon" />
                    <code className="dg-cmd">{s.cmd}</code>
                    <CopyButton text={s.cmd} label="Copy" />
                  </div>
                )}
                <div className="dg-step-note">{s.note}</div>
              </div>
            </li>
          ))}
        </ol>

        <h3 className="dg-subhead">Verify — what the status indicators mean</h3>
        <div className="dg-status-grid">
          {[
            { tone: 'muted', label: 'Simulation', desc: 'Demo mode — server generates synthetic sensor data' },
            { tone: 'accent', label: 'Live Device', desc: 'Device samples accepted while live mode is on — the demo sketches are labelled "Device demo" (vibration/electrical values are samples)' },
            { tone: 'critical', label: 'Device Disconnected', desc: 'Live mode ON but no device message in last 5 seconds' },
          ].map(s => (
            <div key={s.label} className="dg-status-cell">
              <div className="dg-status-top">
                <span className={`dg-marker${s.tone !== 'muted' ? ` dg-marker--${s.tone}` : ''}`} aria-hidden="true" />
                <span className={`dg-status-label dg-st-${s.tone}`}>{s.label}</span>
              </div>
              <div className="dg-status-desc">{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 06 Troubleshooting ── */}
      <section className="dg-section" id="dg-troubleshoot" aria-label="Troubleshooting">
        <SectionHeader n="06" title="Troubleshooting" />
        <div className="dg-faq">
          {FAQ.map((item, i) => <AccordionItem key={i} q={item.q} a={item.a} />)}
        </div>
      </section>

      <footer className="dg-colophon">
        <span>Resilitwin OS — Device guide</span>
        <span>WebSocket · JSON · /ws · Port 3001</span>
      </footer>

    </div>
  );
}
