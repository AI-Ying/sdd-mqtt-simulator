/**
 * @fileoverview MQTT connection manager with reconnection logic
 * @module mqtt-client
 */

const mqtt = require('mqtt');
const EventEmitter = require('events');
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.simple()
  ),
  transports: [new winston.transports.Console()]
});

/**
 * MQTT connection state enum
 * @readonly
 * @enum {string}
 */
const ConnectionState = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  ERROR: 'error'
};

/**
 * MQTT Client wrapper with reconnection and event handling
 */
class MqttClient extends EventEmitter {
  /**
   * Create an MQTT client instance
   * @param {Object} config - MQTT configuration
   * @param {string} config.broker - Broker URL (e.g., mqtt://localhost:1883)
   * @param {string} [config.clientId] - Client identifier
   * @param {number} [config.qos=0] - Default QoS level
   * @param {number} [config.reconnectPeriod=5000] - Reconnect interval in ms
   * @param {number} [config.connectTimeout=30000] - Connection timeout in ms
   */
  constructor(config) {
    super();
    this.config = {
      broker: config.broker,
      clientId: config.clientId || `mqtt-sim-${Date.now()}`,
      qos: config.qos ?? 0,
      reconnectPeriod: config.reconnectPeriod ?? 5000,
      connectTimeout: config.connectTimeout ?? 30000
    };
    this.client = null;
    this.state = ConnectionState.DISCONNECTED;
    this.messageCount = 0;
    this.reconnectAttempts = 0;
  }

  /**
   * Connect to the MQTT broker
   * @returns {Promise<void>}
   */
  async connect() {
    if (this.state === ConnectionState.CONNECTED) {
      logger.warn('Already connected to broker');
      return;
    }

    this.state = ConnectionState.CONNECTING;
    this.emit('stateChange', this.state);

    return new Promise((resolve, reject) => {
      try {
        this.client = mqtt.connect(this.config.broker, {
          clientId: this.config.clientId,
          reconnectPeriod: this.config.reconnectPeriod,
          connectTimeout: this.config.connectTimeout,
          clean: true
        });

        this.client.on('connect', () => {
          this.state = ConnectionState.CONNECTED;
          this.reconnectAttempts = 0;
          logger.info(`Connected to MQTT broker: ${this.config.broker}`);
          this.emit('stateChange', this.state);
          resolve();
        });

        this.client.on('reconnect', () => {
          this.reconnectAttempts++;
          logger.info(`Reconnecting... attempt ${this.reconnectAttempts}`);
          this.emit('reconnecting', this.reconnectAttempts);
        });

        this.client.on('offline', () => {
          this.state = ConnectionState.DISCONNECTED;
          logger.warn('MQTT client offline');
          this.emit('stateChange', this.state);
        });

        this.client.on('error', (err) => {
          this.state = ConnectionState.ERROR;
          logger.error('MQTT error:', err.message);
          this.emit('error', err);
          if (this.state === ConnectionState.CONNECTING) {
            reject(err);
          }
        });

        this.client.on('message', (topic, payload) => {
          this.messageCount++;
          this.emit('message', topic, payload);
        });

        this.client.on('close', () => {
          if (this.state !== ConnectionState.ERROR) {
            this.state = ConnectionState.DISCONNECTED;
          }
          this.emit('stateChange', this.state);
        });

      } catch (err) {
        this.state = ConnectionState.ERROR;
        reject(err);
      }
    });
  }

  /**
   * Disconnect from the MQTT broker
   * @returns {Promise<void>}
   */
  async disconnect() {
    return new Promise((resolve) => {
      if (!this.client) {
        this.state = ConnectionState.DISCONNECTED;
        resolve();
        return;
      }

      this.client.once('close', () => {
        this.state = ConnectionState.DISCONNECTED;
        this.emit('stateChange', this.state);
        resolve();
      });

      this.client.end(false, {}, () => {
        logger.info('Disconnected from MQTT broker');
      });
    });
  }

  /**
   * Publish a message to a topic
   * @param {string} topic - Topic to publish to
   * @param {Object|string} message - Message payload
   * @param {number} [qos] - QoS level (overrides default)
   * @returns {Promise<void>}
   */
  async publish(topic, message, qos) {
    if (this.state !== ConnectionState.CONNECTED) {
      throw new Error(`Cannot publish: not connected (state: ${this.state})`);
    }

    const payload = typeof message === 'string' ? message : JSON.stringify(message);
    const qosLevel = qos ?? this.config.qos;

    return new Promise((resolve, reject) => {
      this.client.publish(topic, payload, { qos: qosLevel }, (err) => {
        if (err) {
          logger.error(`Publish error on ${topic}:`, err.message);
          reject(err);
        } else {
          this.messageCount++;
          logger.debug(`Published to ${topic}: ${payload}`);
          resolve();
        }
      });
    });
  }

  /**
   * Subscribe to a topic pattern
   * @param {string} topic - Topic pattern to subscribe to
   * @param {number} [qos] - QoS level
   * @returns {Promise<void>}
   */
  async subscribe(topic, qos) {
    if (this.state !== ConnectionState.CONNECTED) {
      throw new Error(`Cannot subscribe: not connected (state: ${this.state})`);
    }

    const qosLevel = qos ?? this.config.qos;

    return new Promise((resolve, reject) => {
      this.client.subscribe(topic, { qos: qosLevel }, (err) => {
        if (err) {
          logger.error(`Subscribe error on ${topic}:`, err.message);
          reject(err);
        } else {
          logger.info(`Subscribed to: ${topic}`);
          resolve();
        }
      });
    });
  }

  /**
   * Get connection statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    return {
      state: this.state,
      messageCount: this.messageCount,
      reconnectAttempts: this.reconnectAttempts,
      broker: this.config.broker
    };
  }
}

module.exports = { MqttClient, ConnectionState };
