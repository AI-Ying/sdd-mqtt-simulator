# MQTT Simulator - Technical Specification

## 1. Overview
- **Project name:** MQTT Simulator
- **Type:** Node.js CLI tool with web UI
- **Core functionality:** Simulate industrial IoT device messages for testing MQTT interfaces
- **Target users:** Developers testing MQTT-based MES/IoT systems

## 2. Functionality Specification

### 2.1 Core Features
- [x] Connect to any MQTT broker (configurable host/port)
- [x] Simulate mold temperature machine telemetry data
- [x] Simulate IR camera capture commands and responses
- [x] Web dashboard for real-time monitoring
- [x] Configurable message rate and data patterns

### 2.2 Data Models

#### Mold Temperature Telemetry
```json
{
  "device_id": "string (device identifier)",
  "timestamp": "string (ISO 8601)",
  "temperature": "number (°C, 100-150)",
  "target_temperature": "number (°C, 100-150)",
  "pressure": "number (MPa, 0-2.5)",
  "flow_rate": "number (L/min, 5-20)",
  "alarm": "boolean",
  "alarm_code": "string|null"
}
```

#### IR Camera Capture Command
```json
{
  "command_id": "string (UUID)",
  "timestamp": "string (ISO 8601)",
  "action": "capture",
  "device_id": "string",
  "parameters": {
    "resolution": "640x480|string",
    "format": "jpeg|string"
  }
}
```

#### IR Camera Capture Response
```json
{
  "command_id": "string (matches request)",
  "timestamp": "string (ISO 8601)",
  "status": "success|error",
  "image_url": "string|null",
  "temperature_data": {
    "max": "number (°C)",
    "min": "number (°C)",
    "avg": "number (°C)",
    "hotspot": { "x": "number", "y": "number", "temp": "number" }
  }
}
```

### 2.3 User Interactions
- Configure broker host/port via `config/default.json`
- Start/stop simulators via web dashboard
- View real-time message statistics on dashboard
- Adjust message rate (ms between messages)
- Subscribe to command topics to trigger IR captures from dashboard

### 2.4 Edge Cases
- Handle broker disconnection with exponential backoff reconnection
- Validate message payloads before publishing
- Rate limiting to prevent flooding (minimum 100ms between messages)
- Graceful shutdown on SIGINT/SIGTERM

## 3. Acceptance Criteria
- [x] Can connect to MQTT broker and publish/receive messages
- [x] Successfully simulates mold temperature data with realistic values
- [x] Successfully simulates IR camera capture workflow
- [x] Web UI displays connection status and message statistics
- [x] Unit tests cover core functionality
- [x] Code compiles/builds without errors

## 4. Technical Stack
- Runtime: Node.js 18+
- MQTT Client: mqtt.js
- Web UI: Express + vanilla HTML/JS + Socket.IO
- Testing: Jest

## 5. File Structure
```
sdd-demo/
├── src/
│   ├── index.js          # Entry point
│   ├── mqtt-client.js    # MQTT connection manager
│   ├── simulators/       # Simulator modules
│   │   ├── mold-temp.js  # Mold temperature simulator
│   │   └── ir-camera.js  # IR camera simulator
│   └── web/
│       └── server.js     # Web dashboard server
├── public/
│   └── index.html        # Dashboard UI
├── tests/
│   ├── mold-temp.test.js # Unit tests
│   └── ir-camera.test.js # Unit tests
├── config/
│   └── default.json      # Default configuration
├── package.json
├── SPEC.md
└── README.md
```

## 6. Implementation Notes
- MQTT topic structure: `{enterprise}/{factory}/{area}/{line}/mold_temp/main/...`
- Temperature range: 100-150°C for mold temp
- Support QoS 0 and QoS 1
- Graceful shutdown handling
- Web dashboard on port 3000
- Socket.IO for real-time dashboard updates
