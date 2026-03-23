/**
 * @fileoverview Unit tests for IRCameraSimulator
 */

const { IRCameraSimulator } = require('../src/simulators/ir-camera');

describe('IRCameraSimulator', () => {
  let simulator;

  beforeEach(() => {
    simulator = new IRCameraSimulator({
      deviceId: 'TEST-CAM-001',
      processingDelay: 50
    });
  });

  describe('constructor', () => {
    it('should create simulator with default options', () => {
      const defaultSim = new IRCameraSimulator();
      expect(defaultSim.deviceId).toBe('IR-CAM-001');
      expect(defaultSim.processingDelay).toBe(500);
    });

    it('should create simulator with custom options', () => {
      expect(simulator.deviceId).toBe('TEST-CAM-001');
      expect(simulator.processingDelay).toBe(50);
    });

    it('should have empty pending commands initially', () => {
      expect(simulator.getPendingCount()).toBe(0);
    });
  });

  describe('createCaptureCommand()', () => {
    it('should create a valid capture command', () => {
      const command = simulator.createCaptureCommand();

      expect(command).toHaveProperty('command_id');
      expect(command).toHaveProperty('timestamp');
      expect(command).toHaveProperty('action', 'capture');
      expect(command).toHaveProperty('device_id', 'TEST-CAM-001');
      expect(command).toHaveProperty('parameters');
    });

    it('should generate unique command IDs', () => {
      const cmd1 = simulator.createCaptureCommand();
      const cmd2 = simulator.createCaptureCommand();
      expect(cmd1.command_id).not.toBe(cmd2.command_id);
    });

    it('should accept custom parameters', () => {
      const command = simulator.createCaptureCommand({
        resolution: '1280x720',
        format: 'png'
      });

      expect(command.parameters.resolution).toBe('1280x720');
      expect(command.parameters.format).toBe('png');
    });

    it('should use default parameters when not provided', () => {
      const command = simulator.createCaptureCommand();

      expect(command.parameters.resolution).toBe('640x480');
      expect(command.parameters.format).toBe('jpeg');
    });

    it('should add command to pending queue', () => {
      const command = simulator.createCaptureCommand();
      expect(simulator.getPendingCount()).toBe(1);
    });

    it('should generate valid ISO 8601 timestamp', () => {
      const command = simulator.createCaptureCommand();
      const timestamp = new Date(command.timestamp);
      expect(timestamp).toBeInstanceOf(Date);
      expect(isNaN(timestamp.getTime())).toBe(false);
    });
  });

  describe('processCapture()', () => {
    it('should generate a successful capture response', async () => {
      const command = simulator.createCaptureCommand();
      const response = await simulator.processCapture(command);

      expect(response).toHaveProperty('command_id', command.command_id);
      expect(response).toHaveProperty('status', 'success');
      expect(response).toHaveProperty('image_url');
      expect(response.image_url).toContain(command.command_id);
      expect(response).toHaveProperty('temperature_data');
    });

    it('should include temperature data in response', async () => {
      const command = simulator.createCaptureCommand();
      const response = await simulator.processCapture(command);
      const td = response.temperature_data;

      expect(td).toHaveProperty('max');
      expect(td).toHaveProperty('min');
      expect(td).toHaveProperty('avg');
      expect(td).toHaveProperty('hotspot');
      expect(td.hotspot).toHaveProperty('x');
      expect(td.hotspot).toHaveProperty('y');
      expect(td.hotspot).toHaveProperty('temp');
    });

    it('should have valid temperature ranges', async () => {
      const command = simulator.createCaptureCommand();
      const response = await simulator.processCapture(command);
      const td = response.temperature_data;

      expect(td.max).toBeGreaterThan(td.min);
      expect(td.avg).toBeGreaterThanOrEqual(td.min);
      expect(td.avg).toBeLessThanOrEqual(td.max);
      expect(td.hotspot.temp).toBe(td.max);
    });

    it('should remove command from pending after processing', async () => {
      const command = simulator.createCaptureCommand();
      expect(simulator.getPendingCount()).toBe(1);

      await simulator.processCapture(command);
      expect(simulator.getPendingCount()).toBe(0);
    });

    it('should process by command ID', async () => {
      const command = simulator.createCaptureCommand();
      const response = await simulator.processCapture(command.command_id);

      expect(response.status).toBe('success');
    });

    it('should return error for unknown command ID', async () => {
      const response = await simulator.processCapture('unknown-id-123');

      expect(response.status).toBe('error');
      expect(response.error).toBe('Command not found');
    });

    it('should emit response event', async () => {
      let eventReceived = false;
      simulator.on('response', (response) => {
        eventReceived = true;
      });

      const command = simulator.createCaptureCommand();
      await simulator.processCapture(command);

      expect(eventReceived).toBe(true);
    });

    it('should simulate processing delay', async () => {
      const start = Date.now();
      const command = simulator.createCaptureCommand();
      await simulator.processCapture(command);
      const elapsed = Date.now() - start;

      expect(elapsed).toBeGreaterThanOrEqual(50);
    });
  });

  describe('handleCommandMessage()', () => {
    it('should parse JSON string payload', async () => {
      const command = {
        command_id: 'test-cmd-123',
        timestamp: new Date().toISOString(),
        action: 'capture',
        device_id: 'TEST-CAM-001',
        parameters: { resolution: '640x480', format: 'jpeg' }
      };

      const response = await simulator.handleCommandMessage(
        'test/topic',
        JSON.stringify(command)
      );

      expect(response.status).toBe('success');
    });

    it('should handle Buffer payload', async () => {
      const command = {
        command_id: 'test-cmd-456',
        timestamp: new Date().toISOString(),
        action: 'capture',
        device_id: 'TEST-CAM-001',
        parameters: { resolution: '640x480', format: 'jpeg' }
      };

      const response = await simulator.handleCommandMessage(
        'test/topic',
        Buffer.from(JSON.stringify(command))
      );

      expect(response.status).toBe('success');
    });

    it('should return error for invalid JSON', async () => {
      const response = await simulator.handleCommandMessage(
        'test/topic',
        'not valid json {'
      );

      expect(response.status).toBe('error');
      expect(response.error).toContain('Parse error');
    });

    it('should return error for unknown action', async () => {
      const command = {
        command_id: 'test-cmd-789',
        timestamp: new Date().toISOString(),
        action: 'unknown_action',
        device_id: 'TEST-CAM-001',
        parameters: {}
      };

      const response = await simulator.handleCommandMessage(
        'test/topic',
        JSON.stringify(command)
      );

      expect(response.status).toBe('error');
      expect(response.error).toContain('Unknown action');
    });

    it('should emit command event', async () => {
      let commandReceived = null;
      simulator.on('command', (cmd) => {
        commandReceived = cmd;
      });

      const command = {
        command_id: 'test-cmd-emit',
        timestamp: new Date().toISOString(),
        action: 'capture',
        device_id: 'TEST-CAM-001',
        parameters: { resolution: '640x480', format: 'jpeg' }
      };

      await simulator.handleCommandMessage('test/topic', JSON.stringify(command));

      expect(commandReceived).not.toBeNull();
      expect(commandReceived.command_id).toBe('test-cmd-emit');
    });
  });

  describe('hotspot coordinates', () => {
    it('should be within image bounds', async () => {
      for (let i = 0; i < 10; i++) {
        const command = simulator.createCaptureCommand();
        const response = await simulator.processCapture(command);

        expect(response.temperature_data.hotspot.x).toBeGreaterThanOrEqual(0);
        expect(response.temperature_data.hotspot.x).toBeLessThanOrEqual(640);
        expect(response.temperature_data.hotspot.y).toBeGreaterThanOrEqual(0);
        expect(response.temperature_data.hotspot.y).toBeLessThanOrEqual(480);
      }
    });
  });
});
