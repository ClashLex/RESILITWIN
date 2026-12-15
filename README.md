# ResiliTwin — Equipment Operations

ResiliTwin is an equipment operations demo for **Motor MK7**, **Compressor CX2**, and **Pump PX1**. The homepage features a Motor MK7 twin preview and a compact inventory with current telemetry state. Open an asset to review readings, vibration events, and its interactive 3D inspection model. Events link to retained samples when available. The model provides component context; it does not locate a fault from a single vibration reading. The interface includes a custom SVG light/dark appearance switch, an SVG favicon, and Prosto One display typography.

## Run locally

Use **Node.js 22.12 or newer**. From the repository root:

```sh
npm ci
npm run dev
```

- **Workspace:** `http://localhost:3000`
- **API:** `http://localhost:3001` (`GET /health`)
- **Production build on one origin:** `npm run build` followed by `npm start`. The server serves the built workspace at `http://localhost:3001`.
- **Regression checks:** `npm test` covers simulation, telemetry ordering, history persistence, stable plot ranges, linked events, assistant streams, and the Twin models and render loop.

If port 3001 is occupied, set `PORT` in the terminal before starting development. For example, in PowerShell: `$env:PORT = '3002'; npm run dev`. The frontend proxy uses the same value, so the workspace still opens on port 3000.

To configure the backend, copy `server/.env.example` to `server/.env`. The server loads it automatically. OpenRouter is optional; when unavailable, the assistant explains data using local rules.

| Server variable | Purpose |
| --- | --- |
| `PORT` | HTTP and WebSocket listener (defaults to `3001`) |
| `OPENROUTER_API_KEY` | Enables external assistant responses |
| `OPENROUTER_MODEL` | Overrides the default OpenRouter model |
| `API_AUTH_TOKEN` | Optional bearer token for chat and control requests. Operators enter it in **Settings → Operator access**. |
| `DEVICE_WS_TOKEN` | Optional token for incoming device samples; dashboard subscriptions still receive telemetry. |
| `CLIENT_ORIGINS` | Comma-separated frontend origins for HTTP CORS and browser WebSocket origin checks |
| `TELEMETRY_HISTORY_FILE` | Optional path on a writable volume. Every five seconds the server snapshots the trailing 60 samples per asset; it restores that window on restart. |

Use the token and allowed-origin settings for a hosted environment. The read API and telemetry subscriptions are designed for a trusted network; put the service behind access control if telemetry is private. The OpenRouter key belongs on the server.

## Telemetry and device setup

Open **Devices** and choose **Raspberry Pi 40-pin**, **classic ESP32 DevKitC / ESP32 Dev Module**, or **NodeMCU 1.0 ESP-12E** USB board. The NodeMCU sketch is for the USB-powered development board, not a bare ESP8266 module or an Arduino serial bridge. Select the intended asset before copying the sketch. [Read the detailed 3.3 V wiring guide](docs/wiring-guide.md) for the supported board variants, breadboard setup, sensor pin order, and pull-up details.

At a high level, both sensors use 3.3 V and common ground. Raspberry Pi uses BCM GPIO17 / physical pin 11 for SW-420 DO and BCM GPIO4 / physical pin 7 for DHT22 DATA. Classic ESP32 uses GPIO34 / IO34 for SW-420 DO and GPIO21 / IO21 for DHT22 DATA. NodeMCU uses D6 / GPIO12 for SW-420 DO and D2 / GPIO4 for DHT22 DATA. The guide gives the complete pin and power mapping and DHT22/SW-420 notes.

Enable device ingest in **Devices** or **Settings** after configuring the device. The browser **Local simulation** is synthetic telemetry. The sketches are labeled **Device demo** and attempt a DHT22 reading about every 2.5 seconds. Temperature is measured; vibration is a binary switch-state proxy, and voltage and current are sample values.

Connect a viewer on the server computer to `ws://localhost:3001/ws?machine=Motor%20MK7`. From another device, replace `localhost` with the server computer’s reachable LAN address. A viewer receives a `history` message containing up to 60 samples, then `sensor` and `status` messages. These messages report availability separately from sample provenance. A device can connect to that same path with its own asset name. Append `&token=…` only if the optional `DEVICE_WS_TOKEN` is configured for ingest; browser dashboard subscriptions do not use the ingest token. A connection without a `machine` query uses the server’s current default asset.

Device samples include `source` (a device identifier), `vibration`, `temperature`, `voltage`, `current`, and `rul`. The server timestamps them, assigns the vibration severity, and broadcasts them only on the matching asset channel. With live ingest enabled, a silent or disconnected device leaves its last reading visible and marked **stale**; an asset with no device readings waits for its first sample. Server simulation runs when ingest is disabled. The standalone workspace can run its own labeled **Local simulation** when no server is available.

The `rul` field is displayed as a **0–100 remaining-life index**. It is a vibration-derived demonstration score with no units of time and no validated predictive value.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/api/history?machine=Motor%20MK7` | Trailing telemetry |
| `GET` / `POST` | `/api/machine` | Get or set the default asset (`machineId`) |
| `GET` | `/api/mode?machine=Motor%20MK7` | Ingest setting and device status for an asset |
| `POST` | `/api/mode` | Toggle device ingest (`live`, optionally `machineId`) |
| `POST` | `/api/trigger-anomaly` | Inject a vibration spike in simulation (`machine`) |
| `GET` | `/api/ai-status` | AI configuration and model |
| `POST` | `/api/chat` | Stream a response from a `message` and `systemSnapshot` |

## Deployment

### Cloudflare Pages

The root `wrangler.toml` is a [Cloudflare Pages configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/), not a Workers project. In Pages, use the repository root, `npm run build` as the build command, and `client/dist` as the output directory. Use the [v3 build image](https://developers.cloudflare.com/pages/configuration/build-image/#v3-build-system), which defaults to Node.js 22, or set `NODE_VERSION` to a supported version of Node.js 22.12 or newer. Pages’ [built-in SPA fallback](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering) handles direct links to asset routes, Devices, and Settings.

To preview the Pages build locally:

```sh
npm run build
npx wrangler pages dev client/dist
```

Leave `VITE_BACKEND_URL` unset for the standalone **Local simulation** demo. To use device ingest, server history, or the server API, host the Express/WebSocket service separately on a Node.js host that supports WebSocket upgrades. Set `VITE_BACKEND_URL=https://telemetry.example.com` in the **frontend build environment** and rebuild. Use the backend origin, without an `/api` or `/ws` path: the client uses it for HTTPS REST requests and derives the `wss://` telemetry connection. On the backend, add the Pages site's origin to `CLIENT_ORIGINS`. This controls HTTP CORS and browser WebSocket origin checks; it is not authentication.

Vercel can also serve the static frontend using the settings in `vercel.json` and the same separate-backend setup.

## Workspace architecture

- **Overview (`/`)** leads with the Motor MK7 preview, then shows a compact inventory for all three assets with telemetry freshness/source, summary counts, and an inspect link. Open an asset to investigate.
- **Asset workspace (`/assets/motor-mk7/live`)** keeps identity, source, and freshness in view while moving between Live readings, the Twin, and Events. An event can link to its exact retained sample; a missing sample is reported explicitly.
- **Devices (`/devices`)** is the setup playbook. **Settings (`/settings`)** contains workspace preferences, ingest mode, and operator access. The assistant is available with an asset in context.
- Asset routes are `/assets/motor-mk7/live`, `/assets/motor-mk7/twin`, and `/assets/motor-mk7/events` (with matching `compressor-cx2` and `pump-px1` routes). Existing `?view=…&asset=…` bookmarks still resolve, including `#event-history` and its optional event identifier. The selected asset and section survive refresh and browser Back/Forward.

The information architecture follows [Cloudscape’s resource collection and details patterns](https://cloudscape.design/patterns/resource-management/view/split-view/) and [Grafana’s overview-to-drill-down guidance](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/). Following [Primer’s navigation guidance](https://primer.style/product/ui-patterns/navigation/), asset-local views are ordinary links because they change the URL. The layout uses a monochrome palette; status and wiring labels remain meaningful without color.

React handles the workspace, Three.js renders the model, and Express/WebSocket handles telemetry. Navigation, mode control, and automatic assistant reports live in separate hooks rather than in the application layout. `artifacts/`, `lib/`, and `scripts/` remain outside the active app workspaces.

### React Bits

The workspace vendors applicable [React Bits](https://reactbits.dev/) JavaScript and CSS locally. The components are adapted to the monochrome theme, existing URLs and state, and the workspace’s interaction requirements. Telemetry plots, equipment models, wiring diagrams, the compact native inventory, and other controls without a suitable catalog equivalent remain app components.

| React Bits component | Workspace use |
| --- | --- |
| PillNav | Primary, utility, and asset-view navigation |
| GlideSelect | Asset selector and diagnostic severity filter |
| ElasticSlider | Twin camera zoom |
| AnimatedList | Recent vibration event selection |
| BellToggle | Device mode on Settings and Devices |
| Stepper | Setup-guide section navigation |
| VoicePill | Existing Web Speech start/stop control |
| SpecularButton | Shared action buttons |
| SpotlightCard | Twin inspection rail |

React Bits code is covered by its own [license and copyright notice](client/public/third-party/react-bits-license.txt). The notice is also included in the frontend build.

### 3D equipment inspection

The Twin view builds the motor, compressor, and pump locally from procedural meshes. Select one of six model parts to reframe the camera and read its role. The HUD provides zoom buttons and a slider, motion, auto-orbit, wireframe, labels, and reset controls. Drag or swipe to orbit, pinch to zoom, or focus the model to use wheel zoom and the keyboard. Auto-orbit starts when selected and pauses briefly during manual camera movement. The models and shaft motion are illustrative; the readings and condition beacon describe the asset as a whole.

The viewer uses [Three.js r187](https://github.com/mrdoob/three.js/releases/tag/r187) and WebGL 2. It uses a [generated room environment](https://threejs.org/docs/pages/RoomEnvironment.html) for metal reflections, instanced fasteners, bounds-based camera framing, and a capped pixel ratio. Idle views redraw on demand; rendering stops off-screen or when the tab is hidden. Browsers without a working WebGL context can still show the equipment schematic and readings.
