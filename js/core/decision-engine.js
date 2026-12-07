/* ============================================================
   SmartGuard AI Agent — Decision Engine
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from './event-bus.js';
import { riskSystem } from './risk-system.js';

class DecisionEngine {
  constructor() {
    this.lastSensorData = null;
    this.actionLog = [];
    this.maxActions = 100;
    this._setupListeners();
  }

  _setupListeners() {
    eventBus.on(EVENTS.SENSOR_UPDATE, (data) => {
      this.lastSensorData = data;
      this.evaluate(data);
    });
  }

  /**
   * Main evaluation — runs every sensor cycle
   */
  evaluate(data) {
    const actions = [];

    // --- Driver Safety Evaluation ---
    const driverRisk = this._evaluateDriver(data.driver);
    if (driverRisk.level > 0) {
      riskSystem.updateAgentRisk('driver-safety', driverRisk.level, driverRisk.reasons);
      actions.push(...driverRisk.actions);
    } else {
      riskSystem.clearAgentRisk('driver-safety');
    }

    // --- Vehicle Health Evaluation ---
    const vehicleRisk = this._evaluateVehicle(data.vehicle);
    if (vehicleRisk.level > 0) {
      riskSystem.updateAgentRisk('vehicle-health', vehicleRisk.level, vehicleRisk.reasons);
      actions.push(...vehicleRisk.actions);
    } else {
      riskSystem.clearAgentRisk('vehicle-health');
    }

    // --- Accident Evaluation ---
    const accidentRisk = this._evaluateAccident(data.vehicle, data.environment);
    if (accidentRisk.level > 0) {
      riskSystem.updateAgentRisk('accident-response', accidentRisk.level, accidentRisk.reasons);
      actions.push(...accidentRisk.actions);
    } else {
      riskSystem.clearAgentRisk('accident-response');
    }

    // --- Emergency Vehicle Evaluation ---
    const emergencyRisk = this._evaluateEmergency(data.emergency);
    if (emergencyRisk.level > 0) {
      riskSystem.updateAgentRisk('emergency-vehicle', emergencyRisk.level, emergencyRisk.reasons);
      actions.push(...emergencyRisk.actions);
    } else {
      riskSystem.clearAgentRisk('emergency-vehicle');
    }

    // --- Road Hazard Evaluation ---
    const roadRisk = this._evaluateRoad(data.environment);
    if (roadRisk.level > 0) {
      riskSystem.updateAgentRisk('road-intelligence', roadRisk.level, roadRisk.reasons);
      actions.push(...roadRisk.actions);
    } else {
      riskSystem.clearAgentRisk('road-intelligence');
    }

    // Dispatch actions
    for (const action of actions) {
      this._dispatchAction(action);
    }
  }

  // ========== Driver Safety ==========
  _evaluateDriver(driver) {
    if (!driver) return { level: 0, reasons: [], actions: [] };

    let level = 0;
    const reasons = [];
    const actions = [];
    const C = CONFIG.DRIVER;

    // Eye Closure
    if (driver.eyeClosureDuration >= C.EYE_CLOSURE_CRITICAL_MS) {
      level = Math.max(level, 3);
      reasons.push(`Driver eye closure detected for ${(driver.eyeClosureDuration / 1000).toFixed(1)}s — CRITICAL.`);
      actions.push({ type: 'voice_warning', message: 'Warning! Driver eyes closed. Please stay alert.', level: 3 });
      actions.push({ type: 'buzzer', level: 3 });
    } else if (driver.eyeClosureDuration >= C.EYE_CLOSURE_WARN_MS) {
      level = Math.max(level, 2);
      reasons.push(`Driver eye closure detected for ${(driver.eyeClosureDuration / 1000).toFixed(1)}s.`);
      actions.push({ type: 'voice_warning', message: 'Attention. Prolonged eye closure detected.', level: 2 });
    }

    // Drowsiness Score
    if (driver.drowsinessScore >= C.DROWSINESS_SCORE_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`High drowsiness level detected (${(driver.drowsinessScore * 100).toFixed(0)}%).`);
      actions.push({ type: 'notification', title: 'Critical: Driver Drowsiness', message: 'Driver shows signs of severe drowsiness. Vehicle speed: ' + (this.lastSensorData?.vehicle?.speed || 0).toFixed(0) + ' km/h.' });
      actions.push({ type: 'owner_notification', message: 'Driver drowsiness critical alert triggered.' });
    } else if (driver.drowsinessScore >= C.DROWSINESS_SCORE_WARN) {
      level = Math.max(level, 2);
      reasons.push(`Moderate drowsiness detected (${(driver.drowsinessScore * 100).toFixed(0)}%).`);
      actions.push({ type: 'voice_warning', message: 'You appear drowsy. Consider taking a break.', level: 2 });
    }

    // Yawning
    if (driver.yawnCount >= C.YAWN_CRITICAL_COUNT) {
      level = Math.max(level, 2);
      reasons.push(`Frequent yawning detected (${driver.yawnCount} in last 5 min).`);
    } else if (driver.yawnCount >= C.YAWN_WARN_COUNT) {
      level = Math.max(level, 1);
      reasons.push(`Repeated yawning detected (${driver.yawnCount} in last 5 min).`);
    }

    // Distraction
    if (driver.distractionScore >= C.DISTRACTION_SCORE_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`High driver distraction detected (${(driver.distractionScore * 100).toFixed(0)}%).`);
      actions.push({ type: 'voice_warning', message: 'Please focus on the road. Distraction detected.', level: 3 });
    } else if (driver.distractionScore >= C.DISTRACTION_SCORE_WARN) {
      level = Math.max(level, 2);
      reasons.push(`Driver distraction detected (${(driver.distractionScore * 100).toFixed(0)}%).`);
    }

    // Head Pose
    if (driver.headPoseDeviation >= C.HEAD_POSE_DEVIATION_CRITICAL) {
      level = Math.max(level, 2);
      reasons.push(`Driver looking away from road (${driver.headPoseDeviation.toFixed(0)}° deviation).`);
    } else if (driver.headPoseDeviation >= C.HEAD_POSE_DEVIATION_WARN) {
      level = Math.max(level, 1);
      reasons.push(`Driver head position shifted (${driver.headPoseDeviation.toFixed(0)}° deviation).`);
    }

    // Alcohol
    if (driver.alcoholLevel >= C.ALCOHOL_CRITICAL_LEVEL) {
      level = 3;
      reasons.push(`Alcohol sensor reading elevated: ${driver.alcoholLevel.toFixed(3)} BAC.`);
      actions.push({ type: 'voice_warning', message: 'Critical alert. Elevated alcohol level detected. Please stop the vehicle safely.', level: 3 });
      actions.push({ type: 'owner_notification', message: 'Alcohol alert triggered. BAC: ' + driver.alcoholLevel.toFixed(3) });
      actions.push({ type: 'buzzer', level: 3 });
    } else if (driver.alcoholLevel >= C.ALCOHOL_WARN_LEVEL) {
      level = Math.max(level, 2);
      reasons.push(`Alcohol sensor reading above normal: ${driver.alcoholLevel.toFixed(3)} BAC.`);
      actions.push({ type: 'notification', title: 'Alcohol Warning', message: 'Alcohol sensor reading above threshold.' });
    }

    // Phone detection
    if (driver.phoneDetected) {
      level = Math.max(level, 2);
      reasons.push('Phone usage detected while driving.');
      actions.push({ type: 'voice_warning', message: 'Phone use detected. Please put your phone away.', level: 2 });
    }

    return { level, reasons, actions };
  }

  // ========== Vehicle Health ==========
  _evaluateVehicle(vehicle) {
    if (!vehicle) return { level: 0, reasons: [], actions: [] };

    let level = 0;
    const reasons = [];
    const actions = [];
    const C = CONFIG.VEHICLE;

    // Engine Temperature
    if (vehicle.engineTemp >= C.ENGINE_TEMP_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`Engine temperature critically high: ${vehicle.engineTemp.toFixed(1)}°C.`);
      actions.push({ type: 'voice_warning', message: 'Engine temperature critical. Pull over safely immediately.', level: 3 });
    } else if (vehicle.engineTemp >= C.ENGINE_TEMP_WARN) {
      level = Math.max(level, 2);
      reasons.push(`Engine temperature elevated: ${vehicle.engineTemp.toFixed(1)}°C.`);
      actions.push({ type: 'notification', title: 'Engine Temperature Warning', message: `Engine at ${vehicle.engineTemp.toFixed(1)}°C. Monitor closely.` });
    }

    // Coolant Temperature — check compound condition with engine temp
    if (vehicle.coolantTemp >= C.COOLANT_TEMP_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`Coolant temperature critically high: ${vehicle.coolantTemp.toFixed(1)}°C.`);
    } else if (vehicle.coolantTemp >= C.COOLANT_TEMP_WARN) {
      level = Math.max(level, 2);
      reasons.push(`Coolant temperature elevated: ${vehicle.coolantTemp.toFixed(1)}°C.`);

      // Compound: both engine AND coolant elevated
      if (vehicle.engineTemp >= C.ENGINE_TEMP_WARN) {
        level = Math.max(level, 3);
        reasons.push('Engine and coolant temperatures both elevated — possible cooling system issue.');
        actions.push({ type: 'maintenance', message: 'Inspect cooling system. Both engine and coolant temperatures are abnormally high.' });
      }
    }

    // Oil Pressure
    if (vehicle.oilPressure <= C.OIL_PRESSURE_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`Oil pressure critically low: ${vehicle.oilPressure.toFixed(1)} psi.`);
      actions.push({ type: 'voice_warning', message: 'Oil pressure critically low. Stop the engine when safe.', level: 3 });
    } else if (vehicle.oilPressure <= C.OIL_PRESSURE_WARN) {
      level = Math.max(level, 2);
      reasons.push(`Oil pressure below normal: ${vehicle.oilPressure.toFixed(1)} psi.`);
    }

    // Battery Voltage
    if (vehicle.batteryVoltage <= C.BATTERY_VOLTAGE_CRITICAL) {
      level = Math.max(level, 3);
      reasons.push(`Battery voltage critically low: ${vehicle.batteryVoltage.toFixed(1)}V.`);
    } else if (vehicle.batteryVoltage <= C.BATTERY_VOLTAGE_WARN) {
      level = Math.max(level, 1);
      reasons.push(`Battery voltage below normal: ${vehicle.batteryVoltage.toFixed(1)}V.`);
    }

    // Tyre Pressure — check all four tyres
    const tyres = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
    const tyreLabels = ['Front Left', 'Front Right', 'Rear Left', 'Rear Right'];

    for (let i = 0; i < tyres.length; i++) {
      const pressure = vehicle.tyrePressure?.[tyres[i]];
      if (pressure == null) continue;

      if (pressure <= C.TYRE_PRESSURE_CRITICAL) {
        level = Math.max(level, 3);
        reasons.push(`${tyreLabels[i]} tyre pressure dangerously low: ${pressure.toFixed(1)} psi.`);
        actions.push({ type: 'voice_warning', message: `Warning. ${tyreLabels[i]} tyre pressure dangerously low. Stop safely.`, level: 3 });
      } else if (pressure <= C.TYRE_PRESSURE_WARN) {
        level = Math.max(level, 2);
        reasons.push(`${tyreLabels[i]} tyre pressure low: ${pressure.toFixed(1)} psi.`);
      }
    }

    // RPM
    if (vehicle.rpm >= C.RPM_CRITICAL) {
      level = Math.max(level, 2);
      reasons.push(`Engine RPM very high: ${vehicle.rpm.toFixed(0)}.`);
    } else if (vehicle.rpm >= C.RPM_WARN) {
      level = Math.max(level, 1);
      reasons.push(`Engine RPM elevated: ${vehicle.rpm.toFixed(0)}.`);
    }

    // Vibration
    if (vehicle.vibration >= C.VIBRATION_CRITICAL) {
      level = Math.max(level, 2);
      reasons.push(`Abnormal engine vibration: ${vehicle.vibration.toFixed(2)}g.`);
      actions.push({ type: 'maintenance', message: 'Engine vibration abnormally high. Schedule inspection.' });
    } else if (vehicle.vibration >= C.VIBRATION_WARN) {
      level = Math.max(level, 1);
      reasons.push(`Engine vibration slightly elevated: ${vehicle.vibration.toFixed(2)}g.`);
    }

    // Fault Codes
    if (vehicle.faultCodes && vehicle.faultCodes.length > 0) {
      level = Math.max(level, 2);
      reasons.push(`Active fault codes: ${vehicle.faultCodes.join(', ')}.`);
      actions.push({ type: 'maintenance', message: `OBD fault codes detected: ${vehicle.faultCodes.join(', ')}` });
    }

    // Speed
    if (vehicle.speed >= C.SPEED_CRITICAL) {
      level = Math.max(level, 2);
      reasons.push(`Vehicle speed very high: ${vehicle.speed.toFixed(0)} km/h.`);
    } else if (vehicle.speed >= C.SPEED_WARN) {
      level = Math.max(level, 1);
      reasons.push(`Vehicle speed elevated: ${vehicle.speed.toFixed(0)} km/h.`);
    }

    return { level, reasons, actions };
  }

  // ========== Accident Detection ==========
  _evaluateAccident(vehicle, environment) {
    if (!vehicle) return { level: 0, reasons: [], actions: [] };

    let level = 0;
    const reasons = [];
    const actions = [];
    const C = CONFIG.ACCIDENT;

    const gForce = vehicle.accelerometerMagnitude || 0;
    const speed = vehicle.speed || 0;

    // Only consider accidents at meaningful speeds
    if (speed < C.MIN_SPEED_FOR_ACCIDENT && gForce < C.IMPACT_CRITICAL_G) {
      return { level, reasons, actions };
    }

    if (gForce >= C.IMPACT_CRITICAL_G) {
      level = 3;
      reasons.push(`Severe impact detected: ${gForce.toFixed(1)}g at ${speed.toFixed(0)} km/h.`);
      actions.push({ type: 'accident_trigger', gForce, speed, gps: environment?.gps });
    } else if (gForce >= C.IMPACT_THRESHOLD_G) {
      level = 2;
      reasons.push(`Significant impact detected: ${gForce.toFixed(1)}g at ${speed.toFixed(0)} km/h.`);
      actions.push({ type: 'accident_suspect', gForce, speed, gps: environment?.gps });
    }

    return { level, reasons, actions };
  }

  // ========== Emergency Vehicle ==========
  _evaluateEmergency(emergency) {
    if (!emergency || !emergency.active) return { level: 0, reasons: [], actions: [] };

    let level = 0;
    const reasons = [];
    const actions = [];

    if (emergency.distance != null && emergency.distance <= CONFIG.EMERGENCY.NOTIFICATION_RADIUS_M) {
      level = 1;
      reasons.push(`Emergency vehicle approaching — approximately ${emergency.distance.toFixed(0)}m away.`);
      actions.push({
        type: 'notification',
        title: 'Emergency Vehicle Approaching',
        message: `Emergency vehicle approximately ${emergency.distance.toFixed(0)}m away. Clear the lane safely.`
      });

      if (emergency.distance <= CONFIG.EMERGENCY.INTERSECTION_CHECK_RADIUS_M) {
        level = 2;
        actions.push({ type: 'voice_warning', message: 'Emergency vehicle very close. Please clear the way.', level: 2 });
      }
    }

    return { level, reasons, actions };
  }

  // ========== Road Hazard ==========
  _evaluateRoad(environment) {
    if (!environment || !environment.hazard) return { level: 0, reasons: [], actions: [] };

    let level = 0;
    const reasons = [];
    const actions = [];
    const hazard = environment.hazard;

    if (hazard.active) {
      const severity = hazard.severity || 'low';

      if (severity === 'high') {
        level = 2;
        reasons.push(`Road hazard detected ahead: ${hazard.type}. High severity.`);
        actions.push({ type: 'voice_warning', message: `Caution. ${hazard.type} detected ahead. Slow down.`, level: 2 });
      } else if (severity === 'medium') {
        level = 1;
        reasons.push(`Road hazard detected: ${hazard.type}.`);
        actions.push({ type: 'notification', title: 'Road Hazard', message: `${hazard.type} detected ahead.` });
      } else {
        level = 1;
        reasons.push(`Minor road hazard: ${hazard.type}.`);
      }

      actions.push({
        type: 'record_hazard',
        hazard: hazard.type,
        severity,
        gps: environment.gps
      });
    }

    return { level, reasons, actions };
  }

  // ========== Action Dispatch ==========
  _dispatchAction(action) {
    // Deduplicate: don't fire same action within 5 seconds
    const now = Date.now();
    const key = `${action.type}:${action.message || action.title || ''}`;
    const recentDuplicate = this.actionLog.find(a =>
      a.key === key && (now - a.timestamp) < 5000
    );
    if (recentDuplicate) return;

    this.actionLog.push({ ...action, key, timestamp: now });
    if (this.actionLog.length > this.maxActions) {
      this.actionLog.shift();
    }

    // Emit specific action events
    switch (action.type) {
      case 'voice_warning':
        eventBus.emit(EVENTS.NOTIFICATION_VOICE, action);
        break;
      case 'buzzer':
        eventBus.emit(EVENTS.NOTIFICATION_SOUND, { level: action.level });
        break;
      case 'notification':
        eventBus.emit(EVENTS.NOTIFICATION_NEW, action);
        eventBus.emit(EVENTS.TOAST_SHOW, {
          title: action.title,
          message: action.message,
          level: action.level || riskSystem.currentLevel
        });
        break;
      case 'owner_notification':
        eventBus.emit(EVENTS.NOTIFICATION_NEW, { ...action, isOwnerAlert: true });
        break;
      case 'maintenance':
        eventBus.emit(EVENTS.VEHICLE_MAINTENANCE, action);
        break;
      case 'accident_trigger':
        eventBus.emit(EVENTS.ACCIDENT_DETECTED, action);
        break;
      case 'accident_suspect':
        eventBus.emit(EVENTS.ACCIDENT_DETECTED, { ...action, suspected: true });
        break;
      case 'record_hazard':
        eventBus.emit(EVENTS.ROAD_HAZARD, action);
        break;
      default:
        eventBus.emit(EVENTS.AGENT_ACTION, action);
    }
  }

  /**
   * Get recent action log
   */
  getActionLog(limit = 20) {
    return this.actionLog.slice(-limit);
  }

  /**
   * Reset the engine
   */
  reset() {
    this.lastSensorData = null;
    this.actionLog = [];
    riskSystem.reset();
  }
}

export const decisionEngine = new DecisionEngine();
export default decisionEngine;
