/**
 * @fileoverview IR camera simulator for capture commands and responses
 * @module simulators/ir-camera
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');

/**
 * @typedef {Object} CaptureCommand
 * @property {string} command_id - UUID command identifier
 * @property {string} timestamp - ISO 8601 timestamp
 * @property {string} action - Action type (e.g., 'capture')
 * @property {string} device_id - Target device identifier
 * @property {Object} parameters - Capture parameters
 * @property {string} parameters.resolution - Image resolution
 * @property {string} parameters.format - Image format
 */

/**
 * @typedef {Object} CaptureResponse
 * @property {string} command_id - Matches the request command_id
 * @property {string} timestamp - ISO 8601 timestamp
 * @property {string} status - 'success' or 'error'
 * @property {string|null} image_url - URL to captured image (null if error)
 * @property {Object|null} temperature_data - Temperature analysis data
 * @property {number} temperature_data.max - Maximum temperature °C
 * @property {number} temperature_data.min - Minimum temperature °C
 * @property {number} temperature_data.avg - Average temperature °C
 * @property {Object} temperature_data.hotspot - Hotspot coordinates
 * @property {number} temperature_data.hotspot.x - X coordinate
 * @property {number} temperature_data.hotspot.y - Y coordinate
 * @property {number} temperature_data.hotspot.temp - Hotspot temperature °C
 */

/**
 * @typedef {Object} IRCameraSimulatorOptions
 * @property {string} deviceId - Camera device identifier
 * @property {number} processingDelay - Simulated processing delay in ms
 */

/**
 * IR camera capture simulator
 * Handles capture commands and generates realistic thermal imaging responses
 */
class IRCameraSimulator extends EventEmitter {
  /**
   * Create an IR camera simulator
   * @param {IRCameraSimulatorOptions} options - Simulator configuration
   */
  constructor(options = {}) {
    super();
    this.deviceId = options.deviceId || 'IR-CAM-001';
    this.processingDelay = options.processingDelay || 500;
    this.pendingCommands = new Map();
  }

  /**
   * Generate a random temperature within range
   * @private
   * @param {number} min - Minimum temperature
   * @param {number} max - Maximum temperature
   * @returns {number}
   */
  _randomTemp(min, max) {
    return Math.round((min + Math.random() * (max - min)) * 10) / 10;
  }

  /**
   * Create a capture command
   * @param {Object} [parameters] - Capture parameters
   * @param {string} [parameters.resolution] - Image resolution
   * @param {string} [parameters.format] - Image format
   * @returns {CaptureCommand}
   */
  createCaptureCommand(parameters = {}) {
    const commandId = uuidv4();
    const command = {
      command_id: commandId,
      timestamp: new Date().toISOString(),
      action: 'capture',
      device_id: this.deviceId,
      parameters: {
        resolution: parameters.resolution || '640x480',
        format: parameters.format || 'jpeg'
      }
    };

    this.pendingCommands.set(commandId, command);
    return command;
  }

  /**
   * Process a capture command and generate response
   * @param {CaptureCommand|string} commandOrId - Command to process or command ID
   * @returns {Promise<CaptureResponse>}
   */
  async processCapture(commandOrId) {
    let command;

    if (typeof commandOrId === 'string') {
      command = this.pendingCommands.get(commandOrId);
      if (!command) {
        return this._createErrorResponse(commandOrId, 'Command not found');
      }
    } else {
      command = commandOrId;
    }

    // Simulate processing delay
    await this._delay(this.processingDelay);

    const response = this._generateResponse(command);
    this.pendingCommands.delete(command.command_id);

    this.emit('response', response);
    return response;
  }

  /**
   * Generate a capture response from command
   * @private
   * @param {CaptureCommand} command - Original command
   * @returns {CaptureResponse}
   */
  _generateResponse(command) {
    // Simulate realistic thermal data
    const baseTemp = this._randomTemp(80, 120);
    const maxTemp = baseTemp + this._randomTemp(10, 30);
    const minTemp = baseTemp - this._randomTemp(5, 15);
    const avgTemp = (maxTemp + minTemp) / 2;

    return {
      command_id: command.command_id,
      timestamp: new Date().toISOString(),
      status: 'success',
      image_url: `thermal/${command.command_id}.jpg`,
      temperature_data: {
        max: maxTemp,
        min: minTemp,
        avg: Math.round(avgTemp * 10) / 10,
        hotspot: {
          x: Math.round(Math.random() * 640),
          y: Math.round(Math.random() * 480),
          temp: maxTemp
        }
      }
    };
  }

  /**
   * Create an error response
   * @private
   * @param {string} commandId - Command identifier
   * @param {string} reason - Error reason
   * @returns {CaptureResponse}
   */
  _createErrorResponse(commandId, reason) {
    return {
      command_id: commandId,
      timestamp: new Date().toISOString(),
      status: 'error',
      image_url: null,
      temperature_data: null,
      error: reason
    };
  }

  /**
   * Handle incoming command message (for MQTT integration)
   * @param {string} topic - Message topic
   * @param {Buffer|string} payload - Message payload
   * @returns {Promise<CaptureResponse>}
   */
  async handleCommandMessage(topic, payload) {
    try {
      const command = typeof payload === 'string' ? JSON.parse(payload) : JSON.parse(payload.toString());

      if (command.action === 'capture') {
        this.emit('command', command);
        return await this.processCapture(command);
      } else {
        return this._createErrorResponse(command.command_id || 'unknown', `Unknown action: ${command.action}`);
      }
    } catch (err) {
      return {
        command_id: 'unknown',
        timestamp: new Date().toISOString(),
        status: 'error',
        image_url: null,
        temperature_data: null,
        error: `Parse error: ${err.message}`
      };
    }
  }

  /**
   * Simulate delay
   * @private
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise<void>}
   */
  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get number of pending commands
   * @returns {number}
   */
  getPendingCount() {
    return this.pendingCommands.size;
  }
}

module.exports = { IRCameraSimulator };
