/**
 * @fileoverview Web dashboard server for MQTT simulator control
 * @module web/server
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

/**
 * Web dashboard server with Socket.IO for real-time updates
 */
class WebServer {
  /**
   * Create a web server instance
   * @param {Object} options - Server configuration
   * @param {number} [options.port=3000] - Port to listen on
   */
  constructor(options = {}) {
    this.port = options.port || 3000;
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = new Server(this.server);

    /** @type {Object} Dashboard state */
    this.state = {
      mqttConnected: false,
      moldTempRunning: false,
      messagesSent: 0,
      lastMessage: null
    };

    this._setupRoutes();
    this._setupSocketIO();
  }

  /**
   * Setup Express routes
   * @private
   */
  _setupRoutes() {
    this.app.use(express.json());
    this.app.use(express.static(path.join(__dirname, '../../public')));

    // Health check endpoint
    this.app.get('/api/status', (req, res) => {
      res.json(this.state);
    });

    // Control endpoint for IR camera trigger
    this.app.post('/api/capture', (req, res) => {
      this.emit('captureRequest', req.body);
      res.json({ status: 'requested' });
    });
  }

  /**
   * Setup Socket.IO event handlers
   * @private
   */
  _setupSocketIO() {
    this.io.on('connection', (socket) => {
      console.log('Dashboard client connected');

      // Send current state on connection
      socket.emit('stateUpdate', this.state);

      socket.on('disconnect', () => {
        console.log('Dashboard client disconnected');
      });

      // Handle control commands from dashboard
      socket.on('control', (data) => {
        this.emit('control', data);
      });
    });
  }

  /**
   * Update dashboard state and notify clients
   * @param {Object} updates - State updates to apply
   */
  updateState(updates) {
    this.state = { ...this.state, ...updates };
    this.io.emit('stateUpdate', this.state);
  }

  /**
   * Send a message log entry to dashboard
   * @param {Object} message - Message data to log
   */
  logMessage(message) {
    this.state.messagesSent++;
    this.state.lastMessage = message;
    this.io.emit('message', message);
  }

  /**
   * Start listening on the configured port
   * @returns {Promise<http.Server>}
   */
  async start() {
    return new Promise((resolve) => {
      this.server.listen(this.port, () => {
        console.log(`Dashboard server running on http://localhost:${this.port}`);
        resolve(this.server);
      });
    });
  }

  /**
   * Stop the server
   * @returns {Promise<void>}
   */
  async stop() {
    return new Promise((resolve) => {
      this.server.close(() => {
        console.log('Dashboard server stopped');
        resolve();
      });
    });
  }

  /**
   * Emit an event (for integration with main app)
   * @param {string} eventName - Event name
   * @param {*} data - Event data
   */
  emit(eventName, data) {
    // Proxy to io for socket emissions
    if (eventName === 'control' || eventName === 'captureRequest') {
      // These are handled via event listeners
      this._emitLocal(eventName, data);
    }
  }

  /** @type {Map<string, Function[]>} */
  _listeners = new Map();

  /**
   * Local event emitter for internal control
   * @private
   */
  _emitLocal(eventName, data) {
    const handlers = this._listeners.get(eventName) || [];
    handlers.forEach(h => h(data));
  }

  /**
   * Register event listener
   * @param {string} eventName - Event name
   * @param {Function} handler - Event handler
   */
  on(eventName, handler) {
    if (!this._listeners.has(eventName)) {
      this._listeners.set(eventName, []);
    }
    this._listeners.get(eventName).push(handler);
  }
}

module.exports = { WebServer };
