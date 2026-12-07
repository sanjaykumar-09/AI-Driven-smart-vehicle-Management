/* ============================================================
   SmartGuard AI Agent — Vehicle Health Agent
   ============================================================ */

import { CONFIG } from '../config.js';
import { db } from '../data/db.js';

export class VehicleHealthAgent {
  constructor() {
    this.id = 'vehicle-health';
    this.name = 'Vehicle Health';
    this.icon = '🚗';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.healthScore = 100;
  }

  init() {}
  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running || !data.vehicle) return;

    const v = data.vehicle;
    this.readings = {
      'Engine Temp': { value: `${v.engineTemp.toFixed(1)}°C`, status: this._tempStatus(v.engineTemp, CONFIG.VEHICLE.ENGINE_TEMP_WARN, CONFIG.VEHICLE.ENGINE_TEMP_CRITICAL) },
      'Coolant Temp': { value: `${v.coolantTemp.toFixed(1)}°C`, status: this._tempStatus(v.coolantTemp, CONFIG.VEHICLE.COOLANT_TEMP_WARN, CONFIG.VEHICLE.COOLANT_TEMP_CRITICAL) },
      'Oil Pressure': { value: `${v.oilPressure.toFixed(1)} psi`, status: this._lowStatus(v.oilPressure, CONFIG.VEHICLE.OIL_PRESSURE_WARN, CONFIG.VEHICLE.OIL_PRESSURE_CRITICAL) },
      'Oil Temp': { value: `${v.oilTemp?.toFixed(1) || '—'}°C`, status: v.oilTemp ? this._tempStatus(v.oilTemp, CONFIG.VEHICLE.OIL_TEMP_WARN, CONFIG.VEHICLE.OIL_TEMP_CRITICAL) : 'normal' },
      'Battery': { value: `${v.batteryVoltage.toFixed(1)}V`, status: this._lowStatus(v.batteryVoltage, CONFIG.VEHICLE.BATTERY_VOLTAGE_WARN, CONFIG.VEHICLE.BATTERY_VOLTAGE_CRITICAL) },
      'RPM': { value: v.rpm.toFixed(0), status: this._tempStatus(v.rpm, CONFIG.VEHICLE.RPM_WARN, CONFIG.VEHICLE.RPM_CRITICAL) },
      'Speed': { value: `${v.speed.toFixed(0)} km/h`, status: this._tempStatus(v.speed, CONFIG.VEHICLE.SPEED_WARN, CONFIG.VEHICLE.SPEED_CRITICAL) },
      'Vibration': { value: `${v.vibration.toFixed(2)}g`, status: this._tempStatus(v.vibration, CONFIG.VEHICLE.VIBRATION_WARN, CONFIG.VEHICLE.VIBRATION_CRITICAL) },
      'Tyre FL': { value: `${v.tyrePressure.frontLeft.toFixed(1)} psi`, status: this._lowStatus(v.tyrePressure.frontLeft, CONFIG.VEHICLE.TYRE_PRESSURE_WARN, CONFIG.VEHICLE.TYRE_PRESSURE_CRITICAL) },
      'Tyre FR': { value: `${v.tyrePressure.frontRight.toFixed(1)} psi`, status: this._lowStatus(v.tyrePressure.frontRight, CONFIG.VEHICLE.TYRE_PRESSURE_WARN, CONFIG.VEHICLE.TYRE_PRESSURE_CRITICAL) },
      'Tyre RL': { value: `${v.tyrePressure.rearLeft.toFixed(1)} psi`, status: this._lowStatus(v.tyrePressure.rearLeft, CONFIG.VEHICLE.TYRE_PRESSURE_WARN, CONFIG.VEHICLE.TYRE_PRESSURE_CRITICAL) },
      'Tyre RR': { value: `${v.tyrePressure.rearRight.toFixed(1)} psi`, status: this._lowStatus(v.tyrePressure.rearRight, CONFIG.VEHICLE.TYRE_PRESSURE_WARN, CONFIG.VEHICLE.TYRE_PRESSURE_CRITICAL) }
    };

    if (v.faultCodes && v.faultCodes.length > 0) {
      this.readings['Fault Codes'] = { value: v.faultCodes.join(', '), status: 'critical' };
    }

    this._generateAssessment(v);
  }

  _tempStatus(val, warn, critical) {
    if (val >= critical) return 'critical';
    if (val >= warn) return 'abnormal';
    return 'normal';
  }

  _lowStatus(val, warn, critical) {
    if (val <= critical) return 'critical';
    if (val <= warn) return 'abnormal';
    return 'normal';
  }

  _generateAssessment(v) {
    const C = CONFIG.VEHICLE;
    const issues = [];
    let level = 0;
    let healthDeductions = 0;

    // Compound: Engine + Coolant overheating
    const engineHot = v.engineTemp >= C.ENGINE_TEMP_WARN;
    const coolantHot = v.coolantTemp >= C.COOLANT_TEMP_WARN;

    if (engineHot && coolantHot) {
      level = Math.max(level, 3);
      issues.push(`Engine temperature is elevated (${v.engineTemp.toFixed(1)}°C) and coolant temperature is also increasing (${v.coolantTemp.toFixed(1)}°C). Possible cooling system issue.`);
      healthDeductions += 30;
    } else if (engineHot) {
      level = Math.max(level, 2);
      issues.push(`Engine temperature elevated: ${v.engineTemp.toFixed(1)}°C.`);
      healthDeductions += 15;
    } else if (coolantHot) {
      level = Math.max(level, 2);
      issues.push(`Coolant temperature elevated: ${v.coolantTemp.toFixed(1)}°C.`);
      healthDeductions += 15;
    }

    // Oil pressure
    if (v.oilPressure <= C.OIL_PRESSURE_CRITICAL) {
      level = Math.max(level, 3);
      issues.push(`Oil pressure critically low: ${v.oilPressure.toFixed(1)} psi. Engine damage risk.`);
      healthDeductions += 25;
    } else if (v.oilPressure <= C.OIL_PRESSURE_WARN) {
      level = Math.max(level, 2);
      issues.push(`Oil pressure below normal: ${v.oilPressure.toFixed(1)} psi.`);
      healthDeductions += 10;
    }

    // Battery
    if (v.batteryVoltage <= C.BATTERY_VOLTAGE_CRITICAL) {
      level = Math.max(level, 2);
      issues.push(`Battery voltage critically low: ${v.batteryVoltage.toFixed(1)}V.`);
      healthDeductions += 20;
    } else if (v.batteryVoltage <= C.BATTERY_VOLTAGE_WARN) {
      level = Math.max(level, 1);
      issues.push(`Battery voltage below optimal: ${v.batteryVoltage.toFixed(1)}V.`);
      healthDeductions += 5;
    }

    // Tyres
    const tyres = [
      { name: 'Front-Left', val: v.tyrePressure.frontLeft },
      { name: 'Front-Right', val: v.tyrePressure.frontRight },
      { name: 'Rear-Left', val: v.tyrePressure.rearLeft },
      { name: 'Rear-Right', val: v.tyrePressure.rearRight }
    ];

    for (const tyre of tyres) {
      if (tyre.val <= C.TYRE_PRESSURE_CRITICAL) {
        level = Math.max(level, 3);
        issues.push(`${tyre.name} tyre pressure dangerously low: ${tyre.val.toFixed(1)} psi.`);
        healthDeductions += 20;
      } else if (tyre.val <= C.TYRE_PRESSURE_WARN) {
        level = Math.max(level, 2);
        issues.push(`${tyre.name} tyre pressure low: ${tyre.val.toFixed(1)} psi.`);
        healthDeductions += 8;
      }
    }

    // Vibration
    if (v.vibration >= C.VIBRATION_CRITICAL) {
      level = Math.max(level, 2);
      issues.push(`Abnormal engine vibration detected: ${v.vibration.toFixed(2)}g.`);
      healthDeductions += 10;
    }

    // Fault codes
    if (v.faultCodes && v.faultCodes.length > 0) {
      level = Math.max(level, 2);
      issues.push(`Active OBD fault codes: ${v.faultCodes.join(', ')}.`);
      healthDeductions += v.faultCodes.length * 10;
    }

    this.healthScore = Math.max(0, 100 - healthDeductions);

    if (issues.length === 0) {
      this.assessment = 'All vehicle systems operating within normal parameters. Vehicle health is good.';
      this.riskLevel = 0;
    } else {
      const statusLabel = level >= 3 ? 'CRITICAL' : level >= 2 ? 'WARNING' : 'ATTENTION';
      const recommendation = level >= 3
        ? 'Pull over safely and inspect the vehicle. Do not continue driving.'
        : level >= 2
          ? 'Schedule inspection when safe. Monitor closely.'
          : 'No immediate action required. Monitor the readings.';

      this.assessment = `Vehicle health status: ${statusLabel}\n\n${issues.join('\n\n')}\n\nHealth Score: ${this.healthScore}%\n\nRecommendation:\n${recommendation}`;
      this.riskLevel = level;

      if (level >= 2) {
        this._logAction(`${statusLabel}: ${issues[0].substring(0, 60)}...`);
      }
    }
  }

  _logAction(desc) {
    this.actionHistory.push({
      time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      desc
    });
    if (this.actionHistory.length > 50) this.actionHistory.shift();
  }

  getStatus() {
    return {
      id: this.id,
      name: this.name,
      icon: this.icon,
      running: this.running,
      riskLevel: this.riskLevel,
      assessment: this.assessment,
      readings: this.readings,
      healthScore: this.healthScore,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.healthScore = 100;
    this.actionHistory = [];
  }
}
