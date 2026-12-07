/* ============================================================
   SmartGuard AI Agent — Sensor Data Simulator
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';

class SensorSimulator {
  constructor() {
    this.intervalId = null;
    this.tick = 0;
    this.state = this._getBaselineState();
    this.scenarioModifiers = null; // Applied by ScenarioEngine
  }

  _getBaselineState() {
    return {
      driver: {
        eyesClosed: false,
        eyeClosureDuration: 0,
        blinkRate: 15,
        yawnCount: 0,
        headPoseDeviation: 3,
        lookingAway: false,
        lookAwayDuration: 0,
        alcoholLevel: 0.0,
        drowsinessScore: 0.1,
        distractionScore: 0.05,
        phoneDetected: false
      },
      vehicle: {
        engineTemp: 90,
        rpm: 2200,
        oilPressure: 35,
        oilTemp: 95,
        coolantTemp: 88,
        batteryVoltage: 13.8,
        tyrePressure: {
          frontLeft: 32,
          frontRight: 32,
          rearLeft: 31,
          rearRight: 31
        },
        speed: 55,
        vibration: 1.2,
        faultCodes: [],
        accelerometerMagnitude: 0.3,
        accelerometer: { x: 0.1, y: 0.2, z: 9.8 },
        gyroscope: { x: 0, y: 0, z: 0 }
      },
      environment: {
        gps: {
          lat: 12.9716 + (Math.random() - 0.5) * 0.01,
          lng: 77.5946 + (Math.random() - 0.5) * 0.01
        },
        hazard: {
          active: false,
          type: null,
          severity: null
        },
        traffic: 'moderate',
        weather: 'clear'
      },
      emergency: {
        active: false,
        type: null,
        distance: null,
        eta: null,
        location: null
      }
    };
  }

  /**
   * Generate noise for realistic fluctuation
   */
  _noise(amplitude = 1) {
    return (Math.random() - 0.5) * 2 * amplitude;
  }

  /**
   * Smooth value transition
   */
  _lerp(current, target, speed = 0.05) {
    return current + (target - current) * speed;
  }

  /**
   * Generate one tick of sensor data
   */
  _generateTick() {
    this.tick++;
    const s = this.state;
    const mod = this.scenarioModifiers;

    // ---- Driver data ----
    if (mod && mod.driver) {
      const md = mod.driver;
      if (md.drowsinessScore != null) s.driver.drowsinessScore = this._lerp(s.driver.drowsinessScore, md.drowsinessScore, 0.08);
      if (md.distractionScore != null) s.driver.distractionScore = this._lerp(s.driver.distractionScore, md.distractionScore, 0.08);
      if (md.eyesClosed != null) s.driver.eyesClosed = md.eyesClosed;
      if (md.alcoholLevel != null) s.driver.alcoholLevel = this._lerp(s.driver.alcoholLevel, md.alcoholLevel, 0.05);
      if (md.yawnCount != null) s.driver.yawnCount = md.yawnCount;
      if (md.headPoseDeviation != null) s.driver.headPoseDeviation = this._lerp(s.driver.headPoseDeviation, md.headPoseDeviation, 0.1);
      if (md.phoneDetected != null) s.driver.phoneDetected = md.phoneDetected;
    } else {
      s.driver.drowsinessScore = Math.max(0, Math.min(1, s.driver.drowsinessScore + this._noise(0.02)));
      s.driver.distractionScore = Math.max(0, Math.min(1, s.driver.distractionScore + this._noise(0.015)));
      s.driver.headPoseDeviation = Math.max(0, s.driver.headPoseDeviation + this._noise(1));
    }

    // Eye closure duration
    if (s.driver.eyesClosed) {
      s.driver.eyeClosureDuration += CONFIG.SIMULATION_INTERVAL_MS;
    } else {
      s.driver.eyeClosureDuration = Math.max(0, s.driver.eyeClosureDuration - 500);
    }

    // Blink rate based on drowsiness
    s.driver.blinkRate = 15 - s.driver.drowsinessScore * 8 + this._noise(2);
    s.driver.blinkRate = Math.max(4, Math.min(35, s.driver.blinkRate));

    // ---- Vehicle data ----
    if (mod && mod.vehicle) {
      const mv = mod.vehicle;
      if (mv.engineTemp != null) s.vehicle.engineTemp = this._lerp(s.vehicle.engineTemp, mv.engineTemp, 0.04);
      if (mv.rpm != null) s.vehicle.rpm = this._lerp(s.vehicle.rpm, mv.rpm, 0.06);
      if (mv.oilPressure != null) s.vehicle.oilPressure = this._lerp(s.vehicle.oilPressure, mv.oilPressure, 0.04);
      if (mv.oilTemp != null) s.vehicle.oilTemp = this._lerp(s.vehicle.oilTemp, mv.oilTemp, 0.04);
      if (mv.coolantTemp != null) s.vehicle.coolantTemp = this._lerp(s.vehicle.coolantTemp, mv.coolantTemp, 0.04);
      if (mv.batteryVoltage != null) s.vehicle.batteryVoltage = this._lerp(s.vehicle.batteryVoltage, mv.batteryVoltage, 0.03);
      if (mv.speed != null) s.vehicle.speed = this._lerp(s.vehicle.speed, mv.speed, 0.06);
      if (mv.vibration != null) s.vehicle.vibration = this._lerp(s.vehicle.vibration, mv.vibration, 0.05);
      if (mv.faultCodes) s.vehicle.faultCodes = mv.faultCodes;
      if (mv.accelerometerMagnitude != null) s.vehicle.accelerometerMagnitude = mv.accelerometerMagnitude;

      if (mv.tyrePressure) {
        for (const key of Object.keys(mv.tyrePressure)) {
          s.vehicle.tyrePressure[key] = this._lerp(s.vehicle.tyrePressure[key], mv.tyrePressure[key], 0.03);
        }
      }
    } else {
      s.vehicle.engineTemp += this._noise(0.3);
      s.vehicle.rpm += this._noise(50);
      s.vehicle.oilPressure += this._noise(0.2);
      s.vehicle.coolantTemp += this._noise(0.2);
      s.vehicle.batteryVoltage += this._noise(0.02);
      s.vehicle.speed += this._noise(1.5);
      s.vehicle.vibration += this._noise(0.05);

      // Keep in reasonable bounds
      s.vehicle.engineTemp = Math.max(70, Math.min(130, s.vehicle.engineTemp));
      s.vehicle.rpm = Math.max(700, Math.min(7000, s.vehicle.rpm));
      s.vehicle.oilPressure = Math.max(10, Math.min(45, s.vehicle.oilPressure));
      s.vehicle.coolantTemp = Math.max(65, Math.min(130, s.vehicle.coolantTemp));
      s.vehicle.batteryVoltage = Math.max(10, Math.min(15, s.vehicle.batteryVoltage));
      s.vehicle.speed = Math.max(0, Math.min(180, s.vehicle.speed));
      s.vehicle.vibration = Math.max(0.3, Math.min(8, s.vehicle.vibration));
      s.vehicle.accelerometerMagnitude = Math.max(0, 0.3 + this._noise(0.1));
    }

    // ---- Environment ----
    // GPS simulation — move slightly
    const speedFactor = s.vehicle.speed / 3600000 * CONFIG.SIMULATION_INTERVAL_MS;
    s.environment.gps.lat += speedFactor * (0.008 + this._noise(0.001));
    s.environment.gps.lng += speedFactor * (0.005 + this._noise(0.001));

    if (mod && mod.environment) {
      if (mod.environment.hazard) s.environment.hazard = mod.environment.hazard;
      if (mod.environment.traffic) s.environment.traffic = mod.environment.traffic;
      if (mod.environment.weather) s.environment.weather = mod.environment.weather;
    }

    // ---- Emergency ----
    if (mod && mod.emergency) {
      s.emergency = { ...s.emergency, ...mod.emergency };
    }

    // Deep clone to prevent mutation
    const snapshot = JSON.parse(JSON.stringify(s));
    snapshot.timestamp = Date.now();
    snapshot.tick = this.tick;

    // Emit the sensor data
    eventBus.emit(EVENTS.SENSOR_UPDATE, snapshot);

    return snapshot;
  }

  /**
   * Apply scenario modifiers
   */
  setModifiers(modifiers) {
    this.scenarioModifiers = modifiers;
  }

  /**
   * Clear scenario modifiers (return to normal)
   */
  clearModifiers() {
    this.scenarioModifiers = null;
  }

  /**
   * Start simulation
   */
  start() {
    if (this.intervalId) return;
    this.state = this._getBaselineState();
    this.tick = 0;
    this.intervalId = setInterval(() => this._generateTick(), CONFIG.SIMULATION_INTERVAL_MS);
    console.log('[Simulator] Started.');
  }

  /**
   * Stop simulation
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('[Simulator] Stopped.');
  }

  /**
   * Reset to baseline
   */
  reset() {
    this.stop();
    this.state = this._getBaselineState();
    this.scenarioModifiers = null;
    this.tick = 0;
  }

  /**
   * Get current raw state
   */
  getCurrentState() {
    return JSON.parse(JSON.stringify(this.state));
  }
}

export const sensorSimulator = new SensorSimulator();
export default sensorSimulator;
