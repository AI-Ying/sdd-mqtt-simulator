/**
 * @fileoverview Mold temperature machine simulator
 * @module simulators/mold-temp
 */

const EventEmitter = require('events');

/**
 * @typedef {Object} MoldTempData
 * @property {string} device_id - Device identifier
 * @property {string} timestamp - ISO 8601 timestamp
 * @property {number} temperature - Current temperature in °C
 * @property {number} target_temperature - Target temperature in °C
 * @property {number} pressure - Pressure in MPa
 * @property {number} flow_rate - Flow rate in L/min
 * @property {boolean} alarm - Alarm flag
 * @property {string|null} alarm_code - Alarm code if active
 */

/**
 * @typedef {Object} MoldTempSimulatorOptions
 * @property {string} deviceId - Device identifier
 * @property {number} interval - Publishing interval in ms
 * @property {number} minTemp - Minimum temperature °C
 * @property {number} maxTemp - Maximum temperature °C
 */

/**
 * Mold temperature machine data simulator
 * Generates realistic telemetry data for mold temperature machines
 */
class MoldTempSimulator extends EventEmitter {
  /**
   * Create a mold temperature simulator
   * @param {MoldTempSimulatorOptions} options - Simulator configuration
   */
  constructor(options = {}) {
    super();
    this.deviceId = options.deviceId || 'MOLD-TEMP-001';
    this.interval = options.interval || 2000;
    this.minTemp = options.minTemp || 100;
    this.maxTemp = options.maxTemp || 150;

    /** @type {MoldTempData|null} */
    this.lastData = null;
    this.timer = null;
    this.isRunning = false;

    // Temperature state with gradual drift
    this.currentTemp = this._randomTemp();
    this.targetTemp = this._randomBetween(this.minTemp, this.maxTemp);
    this.pressure = this._randomBetween(0.5, 2.0);
    this.flowRate = this._randomBetween(8, 15);
    this.alarmActive = false;
    this.alarmCode = null;
  }

  /**
   * Generate a random temperature within range
   * @private
   * @returns {number}
   */
  _randomTemp() {
    return this._randomBetween(this.minTemp, this.maxTemp);
  }

  /**
   * Generate a random number between min and max
   * @private
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number}
   */
  _randomBetween(min, max) {
    return Math.round((min + Math.random() * (max - min)) * 10) / 10;
  }

  /**
   * Generate realistic next temperature based on current state
   * @private
   * @returns {number}
   */
  _nextTemperature() {
    // Gradually move toward target
    const diff = this.targetTemp - this.currentTemp;
    const step = diff * 0.1 + (Math.random() - 0.5) * 2;

    let next = this.currentTemp + step;

    // Add occasional spikes (alarm simulation)
    if (Math.random() < 0.02 && !this.alarmActive) {
      this.alarmActive = true;
      this.alarmCode = this._randomAlarmCode();
      next = next + (Math.random() > 0.5 ? 10 : -10);
    }

    // Clear alarm after a few cycles
    if (this.alarmActive && Math.random() < 0.3) {
      this.alarmActive = false;
      this.alarmCode = null;
    }

    // Clamp to valid range
    return Math.max(this.minTemp - 10, Math.min(this.maxTemp + 10, Math.round(next * 10) / 10));
  }

  /**
   * Get a random alarm code
   * @private
   * @returns {string}
   */
  _randomAlarmCode() {
    const codes = ['OVTEMP', 'LOWPRES', 'FLOWERR', 'SENSORERR', 'OVERTIME'];
    return codes[Math.floor(Math.random() * codes.length)];
  }

  /**
   * Generate telemetry data
   * @returns {MoldTempData}
   */
  generate() {
    this.currentTemp = this._nextTemperature();
    this.pressure = Math.max(0, Math.min(2.5, this.pressure + (Math.random() - 0.5) * 0.2));
    this.flowRate = Math.max(5, Math.min(20, this.flowRate + (Math.random() - 0.5) * 1));

    // Occasionally adjust target
    if (Math.random() < 0.05) {
      this.targetTemp = this._randomBetween(this.minTemp, this.maxTemp);
    }

    this.lastData = {
      device_id: this.deviceId,
      timestamp: new Date().toISOString(),
      temperature: this.currentTemp,
      target_temperature: this.targetTemp,
      pressure: Math.round(this.pressure * 100) / 100,
      flow_rate: Math.round(this.flowRate * 10) / 10,
      alarm: this.alarmActive,
      alarm_code: this.alarmCode
    };

    return this.lastData;
  }

  /**
   * Start continuous data generation
   * @param {Function} onData - Callback for each data generation
   */
  start(onData) {
    if (this.isRunning) return;
    this.isRunning = true;

    this.timer = setInterval(() => {
      const data = this.generate();
      this.emit('data', data);
      if (onData) onData(data);
    }, this.interval);

    // Emit initial data
    const initialData = this.generate();
    this.emit('data', initialData);
    if (onData) onData(initialData);
  }

  /**
   * Stop data generation
   */
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
  }

  /**
   * Check if simulator is running
   * @returns {boolean}
   */
  isActive() {
    return this.isRunning;
  }

  /**
   * Get the last generated data
   * @returns {MoldTempData|null}
   */
  getLastData() {
    return this.lastData;
  }
}

module.exports = { MoldTempSimulator };
