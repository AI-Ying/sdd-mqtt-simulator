/**
 * @fileoverview Main entry point for MQTT Simulator
 * @module index
 */

const config = require('../config/default.json');
const { MqttClient } = require('./mqtt-client');
const { MoldTempSimulator } = require('./simulators/mold-temp');
const { IRCameraSimulator } = require('./simulators/ir-camera');
const { WebServer } = require('./web/server');

/**
 * Main application class integrating all components
 */
class MqttSimulator {
  constructor() {
    this.mqtt = new MqttClient(config.mqtt);
    this.moldTemp = new MoldTempSimulator({
      interval: config.simulation.moldTempInterval
    });
    this.irCamera = new IRCameraSimulator();
    this.web = new WebServer({ port: config.web.port });

    this.isRunning = false;
  }

  /**
   * Initialize all components
   */
  async init() {
    // Setup web control handlers
    this.web.on('control', (data) => this.handleControl(data));
    this.web.on('captureRequest', () => this.triggerCapture());

    // Setup MQTT event handlers
    this.mqtt.on('stateChange', (state) => {
      this.web.updateState({ mqttConnected: state === 'connected' });
    });

    this.mqtt.on('message', (topic, payload) => {
      // Handle IR camera commands
      if (topic === config.topics.irCamera.command) {
        this.handleIRCommand(topic, payload);
      }
    });

    // Setup mold temp simulator to publish data
    this.moldTemp.on('data', (data) => {
      if (this.mqtt.state === 'connected') {
        this.mqtt.publish(config.topics.moldTemp.publish, data)
          .then(() => this.web.logMessage({
            type: 'mold_temp',
            topic: config.topics.moldTemp.publish,
            data
          }))
          .catch(err => console.error('Publish error:', err.message));
      }
    });
  }

  /**
   * Handle control commands from dashboard
   * @param {Object} data - Control command data
   */
  handleControl(data) {
    switch (data.action) {
      case 'startMoldTemp':
        if (!this.moldTemp.isActive()) {
          this.moldTemp.start();
          this.web.updateState({ moldTempRunning: true });
        }
        break;
      case 'stopMoldTemp':
        this.moldTemp.stop();
        this.web.updateState({ moldTempRunning: false });
        break;
      case 'triggerCapture':
        this.triggerCapture();
        break;
    }
  }

  /**
   * Trigger an IR camera capture
   */
  async triggerCapture() {
    const command = this.irCamera.createCaptureCommand();
    // Publish command (simulating external trigger)
    if (this.mqtt.state === 'connected') {
      await this.mqtt.publish(config.topics.irCamera.command, command);
    }
    // Process locally
    const response = await this.irCamera.processCapture(command);
    if (this.mqtt.state === 'connected') {
      await this.mqtt.publish(config.topics.irCamera.response, response);
    }
    this.web.logMessage({
      type: 'ir_response',
      topic: config.topics.irCamera.response,
      data: response
    });
  }

  /**
   * Handle incoming IR camera commands from MQTT
   * @param {string} topic - Message topic
   * @param {Buffer|string} payload - Message payload
   */
  async handleIRCommand(topic, payload) {
    const response = await this.irCamera.handleCommandMessage(topic, payload);
    await this.mqtt.publish(config.topics.irCamera.response, response);
    this.web.logMessage({
      type: 'ir_response',
      topic: config.topics.irCamera.response,
      data: response
    });
  }

  /**
   * Connect to MQTT broker and start simulators
   */
  async start() {
    console.log('Starting MQTT Simulator...');

    try {
      // Start web server
      await this.web.start();

      // Connect to MQTT
      await this.mqtt.connect();

      // Subscribe to topics
      await this.mqtt.subscribe(config.topics.moldTemp.subscribe);
      await this.mqtt.subscribe(config.topics.irCamera.command);
      await this.mqtt.subscribe(config.topics.irCamera.response);

      // Auto-start mold temp simulation
      this.moldTemp.start();

      this.isRunning = true;
      console.log('MQTT Simulator running. Dashboard: http://localhost:' + config.web.port);

      // Handle shutdown
      this._setupShutdown();

    } catch (err) {
      console.error('Failed to start:', err.message);
      process.exit(1);
    }
  }

  /**
   * Setup graceful shutdown handlers
   * @private
   */
  _setupShutdown() {
    const shutdown = async () => {
      console.log('\nShutting down...');
      this.moldTemp.stop();
      await this.mqtt.disconnect();
      await this.web.stop();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }

  /**
   * Get current simulator status
   * @returns {Object}
   */
  getStatus() {
    return {
      running: this.isRunning,
      mqtt: this.mqtt.getStats(),
      moldTemp: {
        active: this.moldTemp.isActive(),
        lastData: this.moldTemp.getLastData()
      },
      web: {
        port: this.web.port
      }
    };
  }
}

// Run if executed directly
if (require.main === module) {
  const simulator = new MqttSimulator();
  simulator.init().then(() => simulator.start());
}

module.exports = { MqttSimulator };
