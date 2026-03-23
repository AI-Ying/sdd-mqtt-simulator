# MQTT Simulator

Industrial IoT device message simulator for testing MQTT-based MES/IoT systems.

## Features

- **Mold Temperature Simulation**: Generates realistic telemetry data for mold temperature machines
- **IR Camera Capture Simulation**: Handles capture commands and returns thermal imaging data
- **Web Dashboard**: Real-time monitoring and control via web UI
- **MQTT Integration**: Full MQTT client with QoS support and reconnection handling

## Installation

```bash
npm install
```

## Configuration

Edit `config/default.json` to configure:

- MQTT broker URL and credentials
- Topic structures
- Simulation intervals
- Web server port

## Usage

```bash
# Start the simulator
npm start

# Run tests
npm test
```

## Dashboard

Open http://localhost:3000 after starting the simulator to:
- Monitor connection status
- Start/stop mold temperature simulation
- Trigger IR camera captures
- View real-time message logs

## MQTT Topics

| Topic Pattern | Direction | Description |
|---------------|-----------|-------------|
| `*/mold_temp/main/telemetry` | Publish | Mold temperature data |
| `*/mold_temp/main/command` | Subscribe | Control commands |
| `*/ir_camera/main/command` | Subscribe | IR capture commands |
| `*/ir_camera/main/response` | Publish | Capture responses |

## Message Formats

### Mold Temperature Telemetry
```json
{
  "device_id": "MOLD-TEMP-001",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "temperature": 125.5,
  "target_temperature": 120.0,
  "pressure": 1.5,
  "flow_rate": 12.3,
  "alarm": false,
  "alarm_code": null
}
```

### IR Camera Capture Response
```json
{
  "command_id": "uuid",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "status": "success",
  "image_url": "thermal/uuid.jpg",
  "temperature_data": {
    "max": 145.2,
    "min": 95.8,
    "avg": 120.5,
    "hotspot": { "x": 320, "y": 240, "temp": 145.2 }
  }
}
```

## License

MIT
