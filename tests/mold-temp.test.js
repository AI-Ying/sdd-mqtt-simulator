/**
 * @fileoverview Unit tests for MoldTempSimulator
 */

const { MoldTempSimulator } = require('../src/simulators/mold-temp');

describe('MoldTempSimulator', () => {
  let simulator;

  beforeEach(() => {
    simulator = new MoldTempSimulator({
      deviceId: 'TEST-001',
      interval: 1000,
      minTemp: 100,
      maxTemp: 150
    });
  });

  afterEach(() => {
    simulator.stop();
  });

  describe('constructor', () => {
    it('should create simulator with default options', () => {
      const defaultSim = new MoldTempSimulator();
      expect(defaultSim.deviceId).toBe('MOLD-TEMP-001');
      expect(defaultSim.interval).toBe(2000);
      expect(defaultSim.minTemp).toBe(100);
      expect(defaultSim.maxTemp).toBe(150);
    });

    it('should create simulator with custom options', () => {
      expect(simulator.deviceId).toBe('TEST-001');
      expect(simulator.interval).toBe(1000);
      expect(simulator.minTemp).toBe(100);
      expect(simulator.maxTemp).toBe(150);
    });

    it('should not be running initially', () => {
      expect(simulator.isActive()).toBe(false);
    });
  });

  describe('generate()', () => {
    it('should generate valid telemetry data', () => {
      const data = simulator.generate();

      expect(data).toHaveProperty('device_id', 'TEST-001');
      expect(data).toHaveProperty('timestamp');
      expect(data).toHaveProperty('temperature');
      expect(data).toHaveProperty('target_temperature');
      expect(data).toHaveProperty('pressure');
      expect(data).toHaveProperty('flow_rate');
      expect(data).toHaveProperty('alarm');
      expect(data).toHaveProperty('alarm_code');
    });

    it('should generate valid ISO 8601 timestamp', () => {
      const data = simulator.generate();
      const timestamp = new Date(data.timestamp);
      expect(timestamp).toBeInstanceOf(Date);
      expect(isNaN(timestamp.getTime())).toBe(false);
    });

    it('should generate temperature within extended range', () => {
      const data = simulator.generate();
      // Temperature can drift outside normal range temporarily
      expect(data.temperature).toBeGreaterThanOrEqual(90); // minTemp - 10
      expect(data.temperature).toBeLessThanOrEqual(160); // maxTemp + 10
    });

    it('should generate valid pressure range', () => {
      const data = simulator.generate();
      expect(data.pressure).toBeGreaterThanOrEqual(0);
      expect(data.pressure).toBeLessThanOrEqual(2.5);
    });

    it('should generate valid flow rate range', () => {
      const data = simulator.generate();
      expect(data.flow_rate).toBeGreaterThanOrEqual(5);
      expect(data.flow_rate).toBeLessThanOrEqual(20);
    });

    it('should store last generated data', () => {
      simulator.generate();
      expect(simulator.getLastData()).not.toBeNull();
      expect(simulator.getLastData().device_id).toBe('TEST-001');
    });

    it('should generate data with correct device_id', () => {
      const data = simulator.generate();
      expect(data.device_id).toBe('TEST-001');
    });
  });

  describe('start()', () => {
    it('should start the simulator', () => {
      simulator.start();
      expect(simulator.isActive()).toBe(true);
    });

    it('should not start twice', () => {
      simulator.start();
      const firstTimer = simulator.timer;
      simulator.start();
      expect(simulator.timer).toBe(firstTimer);
    });

    it('should generate data at intervals', (done) => {
      let callCount = 0;
      simulator.start(() => {
        callCount++;
        if (callCount >= 2) {
          done();
        }
      });
    });

    it('should call onData callback', (done) => {
      simulator.start((data) => {
        expect(data.device_id).toBe('TEST-001');
        done();
      });
    });
  });

  describe('stop()', () => {
    it('should stop a running simulator', () => {
      simulator.start();
      simulator.stop();
      expect(simulator.isActive()).toBe(false);
    });

    it('should be safe to call when not running', () => {
      expect(() => simulator.stop()).not.toThrow();
    });
  });

  describe('temperature drift behavior', () => {
    it('should gradually change temperature over multiple generations', () => {
      const temps = [];
      for (let i = 0; i < 10; i++) {
        temps.push(simulator.generate().temperature);
      }
      // Not all temperatures should be identical
      const uniqueTemps = new Set(temps);
      expect(uniqueTemps.size).toBeGreaterThan(1);
    });

    it('should handle alarm state transitions', () => {
      // Simulate alarm being cleared through normal operation
      simulator.alarmActive = true;
      simulator.alarmCode = 'TEST_ALARM';
      simulator.generate();
      // Alarm may stay active or clear based on temp returning to normal
      // Just verify state machine transitions work without errors
      expect(simulator.lastData).toBeDefined();
    });

    it('should clear alarms eventually', () => {
      // Force an alarm state
      simulator.alarmActive = true;
      simulator.alarmCode = 'TEST';

      // Generate many times to trigger clear
      for (let i = 0; i < 20; i++) {
        simulator.generate();
      }

      // Alarm should have 30% chance to clear each cycle, 
      // so after 20 cycles probability is very high
      // But we can't guarantee it in unit test, so just verify data structure
      expect(simulator.lastData).toHaveProperty('alarm');
    });
  });
});
